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
    else cb(new Error('Chỉ chấp nhận file ảnh hoặc PDF'));
  },
});

exports.uploadMiddleware = upload.single('file');

exports.getTenants = async (req, res, next) => {
  try {
    const { active } = req.query;
    const tenants = await prisma.tenant.findMany({
      where: {
        room: { userId: req.user.id },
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
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
      include: {
        room: { select: { id: true, name: true } },
        files: true,
        invoices: { orderBy: [{ year: 'desc' }, { month: 'desc' }], take: 12 },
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
    const room = await prisma.room.findFirst({ where: { id: Number(roomId), userId: req.user.id } });
    if (!room) return res.status(404).json({ success: false, message: 'Phòng không tồn tại', code: 'ROOM_NOT_FOUND' });
    if (room.status === 'MAINTENANCE') {
      return res.status(400).json({ success: false, message: 'Phòng đang bảo trì, không thể thêm khách thuê', code: 'ROOM_MAINTENANCE' });
    }

    const contactPayload = getTenantContactPayloadOrThrow(phone, zaloContact);
    const activeTenantsCount = await prisma.tenant.count({
      where: { roomId: Number(roomId), active: true },
    });
    const isRepresentative = activeTenantsCount === 0;

    const tenant = await prisma.tenant.create({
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
    await prisma.room.update({ where: { id: Number(roomId) }, data: { status: 'OCCUPIED' } });
    res.status(201).json({ success: true, data: tenant });
  } catch (err) { next(err); }
};

exports.updateTenant = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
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

exports.moveOutTenant = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    await prisma.tenant.update({ where: { id: tenant.id }, data: { active: false } });
    const activeTenants = await prisma.tenant.count({ where: { roomId: tenant.roomId, active: true } });
    if (activeTenants === 0) {
      await prisma.room.update({ where: { id: tenant.roomId }, data: { status: 'AVAILABLE' } });
    }
    res.json({ success: true, message: 'Khách đã được chuyển sang phần đã rời đi' });
  } catch (err) { next(err); }
};

exports.deleteTenant = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    await prisma.$transaction([
      prisma.tenantFile.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.invoice.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.tenant.delete({ where: { id: tenant.id } }),
    ]);

    const activeTenants = await prisma.tenant.count({ where: { roomId: tenant.roomId, active: true } });
    if (activeTenants === 0) {
      await prisma.room.update({ where: { id: tenant.roomId }, data: { status: 'AVAILABLE' } });
    }

    res.json({ success: true, message: 'Đã xóa khách thuê hoàn toàn' });
  } catch (err) { next(err); }
};

exports.uploadFile = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });
    if (!req.file) return res.status(400).json({ success: false, message: 'Không có file', code: 'VALIDATION_ERROR' });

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
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });

    const file = await prisma.tenantFile.findFirst({ where: { id: Number(req.params.fileId), tenantId: tenant.id } });
    if (!file) return res.status(404).json({ success: false, message: 'File không tồn tại', code: 'NOT_FOUND' });

    await prisma.tenantFile.delete({ where: { id: file.id } });
    res.json({ success: true, message: 'Đã xóa file' });
  } catch (err) { next(err); }
};

exports.setRepresentative = async (req, res, next) => {
  try {
    const tenant = await prisma.tenant.findFirst({
      where: { id: Number(req.params.id), room: { userId: req.user.id } },
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Khách thuê không tồn tại', code: 'TENANT_NOT_FOUND' });
    if (!tenant.active) {
      return res.status(400).json({ success: false, message: 'Không thể thiết lập người đại diện cho khách đã rời đi', code: 'TENANT_INACTIVE' });
    }

    await prisma.$transaction([
      prisma.tenant.updateMany({
        where: { roomId: tenant.roomId, active: true },
        data: { isRepresentative: false },
      }),
      prisma.tenant.update({
        where: { id: tenant.id },
        data: { isRepresentative: true },
      }),
      prisma.invoice.updateMany({
        where: { roomId: tenant.roomId, paid: false },
        data: { tenantId: tenant.id },
      }),
    ]);

    res.json({ success: true, message: 'Đã thiết lập khách thuê đại diện' });
  } catch (err) { next(err); }
};
