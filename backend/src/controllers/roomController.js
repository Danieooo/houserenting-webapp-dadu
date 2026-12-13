const { existingStatus } = require('../services/bulkBilling');
const { withOwner, missing } = require('../services/ledger');
const { invalid } = require('../utils/billing');
const { billingPeriod, beforePeriod, latestFirst, integer } = require('../utils/billing');
const prisma = require('../config/db');

exports.getRooms = async (req, res, next) => {
  try {
    const period = req.query.month || req.query.year ? billingPeriod(req.query) : null;
    const rooms = await prisma.room.findMany({
      where: { userId: req.user.id, archivedAt: null },
      include: {
        tenants: {
          where: { active: true, archivedAt: null }, orderBy: { id: 'asc' },
          select: {
            id: true, name: true, phone: true, isRepresentative: true,
            ...(period && { invoices: {
              where: { archivedAt: null, ...beforePeriod(period) }, orderBy: latestFirst, take: 1,
              select: { closing: true, month: true, year: true },
            } }),
          },
        },
        invoices: {
          where: { archivedAt: null, ...(period ? beforePeriod(period) : {}) },
          orderBy: latestFirst,
          take: 1,
          select: { tenantId: true, closing: true, electricityNow: true, waterNow: true, totalAmount: true, paidAmount: true, paid: true, month: true, year: true },
        },
        _count: { select: { invoices: { where: { archivedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    });
    if (period) {
      const existing = await prisma.invoice.findMany({ where: { userId: req.user.id, ...period },
        select: { roomId: true, tenantId: true, archivedAt: true } });
      for (const room of rooms) {
        const tenant = room.tenants.find(t => t.isRepresentative) || room.tenants[0];
        if (tenant) room.billingStatus = existingStatus(room, tenant, existing);
      }
    }
    res.json({ success: true, data: rooms });
  } catch (err) { next(err); }
};

exports.getRoom = async (req, res, next) => {
  try {
    const room = await prisma.room.findFirst({
      where: { id: Number(req.params.id), userId: req.user.id, archivedAt: null },
      include: {
        tenants: { where: { active: true, archivedAt: null } },
        invoices: { where: { archivedAt: null }, orderBy: [{ year: 'desc' }, { month: 'desc' }], take: 12 },
      },
    });
    if (!room) return res.status(404).json({ success: false, message: 'Phòng không tồn tại', code: 'ROOM_NOT_FOUND' });
    res.json({ success: true, data: room });
  } catch (err) { next(err); }
};

exports.createRoom = async (req, res, next) => {
  try {
    const { name, floor, area, baseRent, electricPrice, waterPrice, garbageFee } = req.body;
    if (!name || !baseRent) {
      return res.status(400).json({ success: false, message: 'Thiếu tên phòng hoặc giá thuê', code: 'VALIDATION_ERROR' });
    }
    const room = await prisma.room.create({
      data: {
        name,
        floor: floor ? Number(floor) : null,
        area: area ? Number(area) : null,
        baseRent: integer(baseRent, 'Giá thuê', 1),
        electricPrice: integer(electricPrice ?? 3500, 'Giá điện'),
        waterPrice: integer(waterPrice ?? 15000, 'Giá nước'),
        garbageFee: integer(garbageFee ?? 20000, 'Phí rác'),
        userId: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: room });
  } catch (err) { next(err); }
};

exports.updateRoom = async (req, res, next) => {
  try {
    const room = await prisma.room.findFirst({ where: { id: Number(req.params.id), userId: req.user.id, archivedAt: null } });
    if (!room) return res.status(404).json({ success: false, message: 'Phòng không tồn tại', code: 'ROOM_NOT_FOUND' });

    const { name, floor, area, baseRent, electricPrice, waterPrice, garbageFee, status } = req.body;
    const updated = await withOwner(req.user.id, tx => tx.room.update({
      where: { id: room.id, archivedAt: null },
      data: {
        ...(name && { name }),
        floor: floor !== undefined ? (floor ? Number(floor) : null) : undefined,
        area: area !== undefined ? (area ? Number(area) : null) : undefined,
        ...(baseRent !== undefined && { baseRent: integer(baseRent, 'Giá thuê', 1) }),
        ...(electricPrice !== undefined && { electricPrice: integer(electricPrice, 'Giá điện') }),
        ...(waterPrice !== undefined && { waterPrice: integer(waterPrice, 'Giá nước') }),
        ...(garbageFee !== undefined && { garbageFee: integer(garbageFee, 'Phí rác') }),
        ...(status && { status }),
      },
    }));
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

exports.deleteRoom = async (req, res, next) => {
  try {
    const userId = req.user.id;
    await withOwner(userId, async tx => {
      const id = Number(req.params.id);
      const room = await tx.room.findFirst({ where: { id, userId, archivedAt: null } });
      if (!room) missing('Phòng không tồn tại');
      if (room.status === 'OCCUPIED' || await tx.tenant.count({ where: { roomId: id, active: true, archivedAt: null } })) {
        invalid('Không thể lưu trữ phòng đang có người thuê');
      }
      await tx.room.update({ where: { id }, data: { archivedAt: new Date() } });
    });
    res.json({ success: true, message: 'Đã lưu trữ phòng' });
  } catch (err) { next(err); }
};
