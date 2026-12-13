const { readFileSync } = require('node:fs');
const { restoreLocal } = require('../snapshot');
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
restoreLocal(process.env.DADU_RESTORE_URL, data).then(() => {
  console.log('Khôi phục và đối chiếu thành công. Không khôi phục phiên đăng nhập.');
}).catch(error => { console.error(error.message); process.exitCode = 1; });
