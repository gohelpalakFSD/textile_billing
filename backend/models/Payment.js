const { query, queryOne, insert } = require('../utils/dbHelpers');

class Payment {
  constructor(data) {
    this.id = data.id;
    this.vendorId = data.vendorId;
    this.vendorName = data.vendorName;
    this.vendorType = data.vendorType;
    this.paymentType = data.paymentType;
    this.referenceId = data.referenceId;
    this.referenceNumber = data.referenceNumber;
    this.amount = data.amount;
    this.paymentDate = data.paymentDate;
    this.paymentMethod = data.paymentMethod || 'cash';
    this.transactionId = data.transactionId;
    this.notes = data.notes;
    this.createdBy = data.createdBy;
  }

  static async find(queryParams = {}) {
    let sql = `SELECT p.*, v.name as vendor_name 
               FROM payments p 
               LEFT JOIN vendors v ON p.vendorId = v.id 
               WHERE 1=1`;
    const params = [];

    if (queryParams.vendorId) {
      sql += ' AND p.vendorId = ?';
      params.push(queryParams.vendorId);
    }
    if (queryParams.paymentDate) {
      if (queryParams.paymentDate.$gte) {
        sql += ' AND p.paymentDate >= ?';
        params.push(queryParams.paymentDate.$gte);
      }
      if (queryParams.paymentDate.$lte) {
        sql += ' AND p.paymentDate <= ?';
        params.push(queryParams.paymentDate.$lte);
      }
    }

    sql += ' ORDER BY p.paymentDate DESC';
    return await query(sql, params);
  }

  static async findById(id) {
    const sql = 'SELECT * FROM payments WHERE id = ?';
    const payment = await queryOne(sql, [id]);
    return payment ? new Payment(payment) : null;
  }

  async save() {
    if (this.id) {
      const sql = `UPDATE payments SET 
        vendorId = ?, vendorName = ?, vendorType = ?, paymentType = ?,
        referenceId = ?, referenceNumber = ?, amount = ?, paymentDate = ?,
        paymentMethod = ?, transactionId = ?, notes = ?, updatedAt = NOW()
        WHERE id = ?`;
      await query(sql, [
        this.vendorId, this.vendorName, this.vendorType, this.paymentType,
        this.referenceId, this.referenceNumber, this.amount, this.paymentDate,
        this.paymentMethod, this.transactionId, this.notes, this.id
      ]);
      return this;
    } else {
      const sql = `INSERT INTO payments 
        (vendorId, vendorName, vendorType, paymentType, referenceId, referenceNumber,
         amount, paymentDate, paymentMethod, transactionId, notes, createdBy) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const insertId = await insert(sql, [
        this.vendorId, this.vendorName, this.vendorType, this.paymentType,
        this.referenceId, this.referenceNumber, this.amount, this.paymentDate,
        this.paymentMethod, this.transactionId, this.notes, this.createdBy
      ]);
      this.id = insertId;
      return this;
    }
  }

  toJSON() {
    return {
      _id: this.id,
      id: this.id,
      vendorId: this.vendorId,
      vendorName: this.vendorName,
      vendorType: this.vendorType,
      paymentType: this.paymentType,
      referenceId: this.referenceId,
      referenceNumber: this.referenceNumber,
      amount: this.amount,
      paymentDate: this.paymentDate,
      paymentMethod: this.paymentMethod,
      transactionId: this.transactionId,
      notes: this.notes,
      createdBy: this.createdBy
    };
  }
}

module.exports = Payment;
