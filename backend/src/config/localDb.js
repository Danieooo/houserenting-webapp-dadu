// No hostname aliases, URL query overrides, or remote fallback in development.
function assertLocal(url) {
  if (!/^postgresql:\/\/(?:[\w.%:-]+@)?127\.0\.0\.1:\d+\/dadu_(?:dev|test\d*|restore\d*)$/.test(url || '')) {
    throw Error('Dadu local chỉ dùng PostgreSQL riêng tại 127.0.0.1. Chạy bash start-local.sh.');
  }
}
module.exports = { assertLocal };
