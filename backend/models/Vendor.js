// dbHelpers will be required inside methods to avoid circular dependency issues

class Vendor {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.type = data.type;
    this.contactPerson = data.contactPerson;
    this.phone = data.phone;
    this.email = data.email;
    this.address = data.address;
    this.gstNumber = data.gstNumber;
    this.printingRate = data.printingRate || 0;
    this.isActive = data.isActive !== undefined ? data.isActive : true;
  }

  // Find all vendors
  static async find(queryParams = {}) {
    const { query } = require('../utils/dbHelpers');
    let sql = 'SELECT * FROM vendors WHERE 1=1';
    const params = [];

    if (queryParams.type) {
      sql += ' AND type = ?';
      params.push(queryParams.type);
    }

    if (queryParams.isActive !== undefined) {
      sql += ' AND isActive = ?';
      params.push(queryParams.isActive);
    }

    sql += ' ORDER BY name ASC';

    const results = await query(sql, params);
    return results.map(v => new Vendor(v));
  }

  // Find vendor by ID
  static async findById(id) {
    const { queryOne } = require('../utils/dbHelpers');
    const sql = 'SELECT * FROM vendors WHERE id = ?';
    const vendor = await queryOne(sql, [id]);
    return vendor ? new Vendor(vendor) : null;
  }

  // Save vendor (insert or update)
  async save() {
    const { query, insert } = require('../utils/dbHelpers');
    if (this.id) {
      // Update
      const sql = `UPDATE vendors SET 
        name = ?, type = ?, contactPerson = ?, phone = ?, 
        email = ?, address = ?, gstNumber = ?, printingRate = ?, 
        isActive = ?, updatedAt = NOW()
        WHERE id = ?`;
      await query(sql, [
        this.name, this.type, this.contactPerson, this.phone,
        this.email, this.address, this.gstNumber, this.printingRate,
        this.isActive, this.id
      ]);
      return this;
    } else {
      // Insert
      const sql = `INSERT INTO vendors 
        (name, type, contactPerson, phone, email, address, gstNumber, printingRate, isActive) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const insertId = await insert(sql, [
        this.name, this.type, this.contactPerson, this.phone,
        this.email, this.address, this.gstNumber, this.printingRate,
        this.isActive
      ]);
      this.id = insertId;
      return this;
    }
  }

  // Convert to JSON
  toJSON() {
    return {
      _id: this.id,
      id: this.id,
      name: this.name,
      type: this.type,
      contactPerson: this.contactPerson,
      phone: this.phone,
      email: this.email,
      address: this.address,
      gstNumber: this.gstNumber,
      printingRate: this.printingRate,
      isActive: this.isActive
    };
  }
}

module.exports = Vendor;
