const db = require('../config/db');
const { invalid, integer } = require('../utils/billing');
const { withOwner, missing, reconcile } = require('../services/ledger');

exports.list = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const archived = { archivedAt: { not: null } };
    const base = { id: true, archivedAt: true };
    const name = { select: { name: true } };
    const [rooms, tenants, files, bills] = await db.$transaction([
      db.room.findMany({ where: { userId, ...archived }, select: { ...base, name: true } }),
      db.tenant.findMany({ where: { room: { userId }, ...archived }, select: { ...base, name: true, room: name } }),
      db.tenantFile.findMany({ where: { tenant: { room: { userId } }, ...archived }, select: { ...base, label: true, tenant: name } }),
      db.invoice.findMany({ where: { userId, ...archived }, select: { ...base, month: true, year: true, room: name } }),
    ]);
    const item = (type, row, label) => ({ type, id: row.id, archivedAt: row.archivedAt, label });
    const data = [
      ...rooms.map(r => item('room', r, `Phòng · ${r.name}`)),
      ...tenants.map(t => item('tenant', t, `Khách · ${t.name} · ${t.room.name}`)),
      ...files.map(f => item('file', f, `Tệp · ${f.label} · ${f.tenant.name}`)),
      ...bills.map(i => item('invoice', i, `Hóa đơn · ${i.room.name} · ${i.month}/${i.year}`)),
    ].sort((a,b) => b.archivedAt - a.archivedAt);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

exports.restore = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const id = integer(req.params.id, 'Mã hồ sơ', 1);
    const where = { id, archivedAt: { not: null } };
    const data = { archivedAt: null };
    await withOwner(userId, async tx => {
      switch (req.params.type) {
        case 'room': {
          const result = await tx.room.updateMany({ where: { ...where, userId }, data });
          if (!result.count) missing();
          break;
        }
        case 'tenant': {
          const t = await tx.tenant.findFirst({ where: { ...where, room: { userId } }, include: { room: true } });
          if (!t) missing();
          if (t.room.archivedAt) invalid('Hãy khôi phục phòng trước');
          if (t.active) {
            if (t.room.status === 'MAINTENANCE') invalid('Phòng đang bảo trì');
            // Never silently move a former guest in with a new occupant.
            if (await tx.tenant.count({ where: { roomId: t.roomId, active: true, archivedAt: null } })) {
              if (req.body?.asDeparted !== true) {
                throw Object.assign(new Error('Phòng đã có khách. Khôi phục hồ sơ ở mục Đã rời đi?'), { status: 409, code: 'ROOM_REUSED' });
              }
              data.active = false;
            } else {
              data.isRepresentative = true;
              await tx.room.update({ where: { id: t.roomId }, data: { status: 'OCCUPIED' } });
            }
          }
          await tx.tenant.update({ where: { id }, data });
          break;
        }
        case 'file': {
          const f = await tx.tenantFile.findFirst({ where: { ...where, tenant: { room: { userId } } }, include: { tenant: { include: { room: true } } } });
          if (!f) missing();
          if (f.tenant.room.archivedAt) invalid('Hãy khôi phục phòng trước');
          if (f.tenant.archivedAt) invalid('Hãy khôi phục khách thuê trước');
          await tx.tenantFile.update({ where: { id }, data });
          break;
        }
        case 'invoice': {
          const bill = await tx.invoice.findFirst({ where: { ...where, userId } });
          if (!bill) missing();
          await tx.invoice.update({ where: { id }, data });
          await reconcile(tx, userId, bill.tenantId);
          break;
        }
        default: missing();
      }
    });
    res.json({ success: true, message: 'Đã khôi phục' });
  } catch (err) { next(err); }
};
