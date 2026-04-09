const express = require('express');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 生成订单号
function generateOrderNo() {
    return Date.now() + '' + Math.floor(Math.random() * 10000);
}

// 创建订单（购买）
router.post('/', checkLogin, async (req, res) => {
    const { product_id, address_id } = req.body;
    const buyer_id = req.session.user.id;
    // 获取商品信息
    const [products] = await db.query('SELECT * FROM products WHERE id = ? AND status = 1', [product_id]);
    if (products.length === 0) {
        return res.json({ code: 400, message: '商品不存在或已下架' });
    }
    const product = products[0];
    if (product.user_id === buyer_id) {
        return res.json({ code: 400, message: '不能购买自己的商品' });
    }
    const order_no = generateOrderNo();
    const [result] = await db.query(
        'INSERT INTO orders (order_no, product_id, buyer_id, seller_id, address_id, amount) VALUES (?, ?, ?, ?, ?, ?)',
        [order_no, product_id, buyer_id, product.user_id, address_id, product.price]
    );
    // 可选：将商品状态改为已售出（需要增加字段，暂不处理）
    res.json({ code: 200, message: '订单创建成功，请支付', data: { order_id: result.insertId, order_no } });
});

// 获取我的买入订单
router.get('/buy', checkLogin, async (req, res) => {
    const buyer_id = req.session.user.id;
    const [rows] = await db.query(
        `SELECT o.*, p.title as product_name, p.images, u.nickname as seller_name 
         FROM orders o 
         LEFT JOIN products p ON o.product_id = p.id 
         LEFT JOIN users u ON o.seller_id = u.id 
         WHERE o.buyer_id = ? 
         ORDER BY o.create_time DESC`,
        [buyer_id]
    );
    res.json({ code: 200, data: rows });
});

// 获取我的卖出订单
router.get('/sell', checkLogin, async (req, res) => {
    const seller_id = req.session.user.id;
    const [rows] = await db.query(
        `SELECT o.*, p.title as product_name, p.images, u.nickname as buyer_name 
         FROM orders o 
         LEFT JOIN products p ON o.product_id = p.id 
         LEFT JOIN users u ON o.buyer_id = u.id 
         WHERE o.seller_id = ? 
         ORDER BY o.create_time DESC`,
        [seller_id]
    );
    res.json({ code: 200, data: rows });
});

// 更新订单状态（支付、发货、确认收货）
router.put('/:id/status', checkLogin, async (req, res) => {
    const id = req.params.id;
    const { status, pay_method } = req.body;
    const user_id = req.session.user.id;
    let updateSql = 'UPDATE orders SET status = ?';
    const params = [status];
    if (status === 'paid') {
        updateSql += ', pay_status = 1, pay_method = ?, pay_time = NOW()';
        params.push(pay_method);
    }
    updateSql += ' WHERE id = ?';
    params.push(id);
    await db.query(updateSql, params);
    res.json({ code: 200, message: '更新成功' });
});

module.exports = router;