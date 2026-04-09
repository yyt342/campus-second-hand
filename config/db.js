const mysql = require('mysql2');

const pool = mysql.createPool({
    host: 'localhost',
    port: 3308,          // ← 加上这一行，改成你的端口号
    user: 'root',        
    password: '123456', 
    database: 'campus_trading',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool.promise();