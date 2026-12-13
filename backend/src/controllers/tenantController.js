const { withOwner, missing } = require('../services/ledger');
const { invalid, integer } = require('../utils/billing');
const prisma = require('../config/db');
const multer = require('multer');
const { uploadToCloudinary, deleteFromCloudinary } = require('../services/cloudinaryService');
const { buildTenantContactPayload } = require('../utils/tenantContact');

function getTenantContactPayloadOrThrow(phone, zaloContact) {
  try {
    return buildTenantContactPayload({ phone, zaloContact });
  } catch (error) {
    if (error instanceof TypeError) {
      const validationError = new Error('Thông tin liên hệ không hợp lệ');
      validationError.status = 400;
      validationError.code = 'VALIDATION_ERROR';
      throw validationError;
    }

    throw error;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') cb(null, true);
    else cb(Object.assign(new Error('Chỉ chấp nhận file ảnh hoặc PDF'), { status: 400, code: 'VALIDATION_ERROR' }));
  },
});

const receiveFile = upload.single('file');
exports.uploadMiddleware = (req, res, next) => receiveFile(req, res, error => {
  if (error instanceof multer.MulterError) {
    error.status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    if (error.status === 413) error.message = 'Tệp vượt quá 5 MB';
  }
  next(error);
});

exports.getTenants = async (req, res, next) => {
  try {
    const { active } = req.query;
    const tenants = await prisma.tenant.findMany({
      where: {
        archivedAt: null, room: { userId: req.user.id, archivedAt: null },
        ...(active !== undefined && { active: active === 'true' }),
      },
      include: { room: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: tenants });
  } catch (err) { next(err); }
};

exports.getTenant = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
      include: {
        room: { select: { id: true, name: true } },
        files: { where: { archivedAt: null } },
        invoices: { where: { archivedAt: null }, orderBy: [{ year: 'desc' }, { month: 'desc' }], take: 12 },
      },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });
    res.json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

exports.createTenant = async (req, res, next) => {
  try {
    const { name, phone, zaloContact, idCard, roomId, moveInDate, moveOutDate, deposit } = req.body;
    if (!name || !roomId || !moveInDate) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin bắt buộc', code: 'VALIDATION_ERROR' });
    }
    const room = await prisma.room.findFirst({ where: { id: Number(roomId), userId: req.user.id, archivedAt: null } });
    if (!room) return res.status(404).json({ success: false, message: 'Phòng không tồn tại', code: 'ROOM_NOT_FOUND' });
    if (room.status === 'MAINTENANCE') {
      return res.status(400).json({ success: false, message: 'Phòng đang bảo trì, không thể thêm khách thuê', code: 'ROOM_MAINTENANCE' });
    }

    const contactPayload = getTenantContactPayloadOrThrow(phone, zaloContact);
    const tenant = await withOwner(req.user.id, async tx => {
      // Serialize check-ins on this room before deciding who represents it.
      await tx.room.update({ where: { id: room.id, archivedAt: null, status: { not: 'MAINTENANCE' } }, data: { status: 'OCCUPIED' } });
      const activeTenantsCount = await tx.tenant.count({
        where: { roomId: Number(roomId), active: true, archivedAt: null },
      });
      const isRepresentative = activeTenantsCount === 0;

      return tx.tenant.create({
        data: {
          name,
          ...contactPayload,
          idCard: idCard || null,
          roomId: Number(roomId),
          moveInDate: new Date(moveInDate),
          moveOutDate: moveOutDate ? new Date(moveOutDate) : null,
          deposit: deposit ? Number(deposit) : 0,
          isRepresentative,
        },
      });
    });
    res.status(201).json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

exports.updateTenant = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    const { name, phone, zaloContact, idCard, moveInDate, moveOutDate, deposit } = req.body;
    const contactPayload = getTenantContactPayloadOrThrow(phone, zaloContact);
    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        ...(name !== undefined && { name }),
        ...(phone !== undefined && { phone: contactPayload.phone }),
        ...(zaloContact !== undefined && { zaloContact: contactPayload.zaloContact }),
        idCard: idCard !== undefined ? idCard : undefined,
        ...(moveInDate && { moveInDate: new Date(moveInDate) }),
        moveOutDate: moveOutDate !== undefined ? (moveOutDate ? new Date(moveOutDate) : null) : undefined,
        ...(deposit !== undefined && { deposit: Number(deposit) }),
      },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// A departing representative must not leave the remaining tenants without a contact.
async function removeTenant(req, res, next, archive) {
  try {
    await withOwner(req.user.id, async tx => {
      const tenant = await tx.tenant.findFirst({
        where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
      });
      if (!tenant) missing('Khách thuê không tồn tại');
      const { roomId, id } = tenant;
      // For archived records active remembers occupancy so a restore can offer the correct choice.
      await tx.tenant.update({ where: { id }, data: {
        isRepresentative: false, ...(archive ? { archivedAt: new Date() } : { active: false }),
      } });
      if (!tenant.active) return;
      const remaining = await tx.tenant.findFirst({
        where: { roomId, active: true, archivedAt: null }, orderBy: [{ isRepresentative: 'desc' }, { id: 'asc' }],
      });
      if (!remaining) {
        await tx.room.update({ where: { id: roomId }, data: { status: 'AVAILABLE' } });
      } else if (!remaining.isRepresentative) {
        await tx.tenant.update({ where: { id: remaining.id }, data: { isRepresentative: true } });
      }
    });
    res.json({ success: true, message: archive ? 'Đã lưu trữ khách thuê' : 'Khách đã được chuyển sang phần đã rời đi' });
  } catch (err) { next(err); }
}

exports.moveOutTenant = (req, res, next) => removeTenant(req, res, next, false);
exports.deleteTenant = (req, res, next) => removeTenant(req, res, next, true);

// Undo checkout, not a new tenancy: retain the room, lease, deposit and ledger.
exports.moveBackTenant = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const id = integer(req.params.id, 'Mã khách thuê', 1);
    const confirmed = req.body?.occupantIds ?? [];
    if (!Array.isArray(confirmed) || !confirmed.every(Number.isSafeInteger)) invalid('Danh sách khách ở ghép không hợp lệ');
    const guest = await withOwner(userId, async tx => {
      const tenant = await tx.tenant.findFirst({
        where: { id, archivedAt: null, room: { userId, archivedAt: null } },
        include: { room: { select: { status: true } } },
      });
      if (!tenant) missing('Không tìm thấy khách hoặc phòng cũ. Hãy kiểm tra Kho lưu trữ.');
      if (tenant.active) return { id, active: true, roomId: tenant.roomId };
      if (tenant.room.status === 'MAINTENANCE') invalid('Phòng đang bảo trì, chưa thể chuyển khách vào lại.');
      const roomId = tenant.roomId;
      const occupants = await tx.tenant.findMany({
        where: { roomId, active: true, archivedAt: null }, select: { id: true, isRepresentative: true },
      });
      if (occupants.length !== confirmed.length || occupants.some(t => !confirmed.includes(t.id))) {
        throw Object.assign(new Error('Danh sách khách trong phòng đã thay đổi. Hãy kiểm tra và xác nhận lại.'),
          { status: 409, code: 'OCCUPANTS_CHANGED' });
      }
      await tx.room.update({ where: { id: roomId }, data: { status: 'OCCUPIED' } });
      return tx.tenant.update({ where: { id },
        data: { active: true, isRepresentative: !occupants.some(t => t.isRepresentative) },
        select: { id: true, active: true, roomId: true },
      });
    });
    res.json({ success: true, data: guest });
  } catch (err) { next(err); }
};

exports.uploadFile = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });
    if (!req.file) return res.status(400).json({ success: false, message: 'Không có file', code: 'VALIDATION_ERROR' });

    if (process.env.NODE_ENV === 'development') invalid('Tải tệp lên Cloudinary bị tắt khi chạy local');
    const { label } = req.body;
    const result = await uploadToCloudinary(req.file.buffer, 'houserenting/tenants');
    const file = await prisma.tenantFile.create({
      data: { tenantId: tenant.id, label: label || req.file.originalname, url: result.secure_url },
    });
    res.status(201).json({ success: true, data: file });
  } catch (err) { next(err); }
};

exports.deleteFile = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    const file = await prisma.tenantFile.findFirst({ where: { id: Number(req.params.fileId), tenantId: tenant.id, archivedAt: null } });
    if (!file) return res.status(404).json({ success: false, message: 'File không tồn tại', code: 'NOT_FOUND' });

    await prisma.tenantFile.update({ where: { id: file.id }, data: { archivedAt: new Date() } });
    res.json({ success: true, message: 'Đã lưu trữ tệp' });
  } catch (err) { next(err); }
};

exports.setRepresentative = async (req, res, next) => {
  try {
    await withOwner(req.user.id, async tx => {
      const tenant = await tx.tenant.findFirst({
        where: { id: Number(req.params.id), archivedAt: null, room: { userId: req.user.id, archivedAt: null } },
      });
      if (!tenant) missing('Khách thuê không tồn tại');
      if (!tenant.active) invalid('Khách đã rời đi');
      await tx.tenant.updateMany({
        where: { roomId: tenant.roomId, active: true, archivedAt: null }, data: { isRepresentative: false },
      });
      await tx.tenant.update({ where: { id: tenant.id }, data: { isRepresentative: true } });
      // Representation only changes future invoices; issued invoices and payments stay together.
    });
    res.json({ success: true, message: 'Đã thiết lập khách thuê đại diện' });
  } catch (err) { next(err); }
};
