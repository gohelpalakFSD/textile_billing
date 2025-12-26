const { query, queryOne, insert, db } = require('../utils/dbHelpers');

class Cutting {
  constructor(data) {
    this.id = data.id;
    this.chalanNumber = data.chalanNumber;
    this.printingVendorId = data.printingVendorId;
    this.printingVendorName = data.printingVendorName;
    this.totalReturnedMeters = data.totalReturnedMeters;
    this.totalCuttingMeters = data.totalCuttingMeters;
    this.cuttingDate = data.cuttingDate;
    this.status = data.status || 'pending';
    this.notes = data.notes;
    this.createdBy = data.createdBy;
    this.cuttingItems = data.cuttingItems || [];
  }

  static async find(queryParams = {}) {
    let sql = `SELECT c.*, v.name as vendor_name 
               FROM cuttings c 
               LEFT JOIN vendors v ON c.printingVendorId = v.id 
               WHERE 1=1`;
    const params = [];

    if (queryParams.printingVendorId) {
      sql += ' AND c.printingVendorId = ?';
      params.push(queryParams.printingVendorId);
    }
    if (queryParams.status) {
      sql += ' AND c.status = ?';
      params.push(queryParams.status);
    }

    sql += ' ORDER BY c.cuttingDate DESC';
    const cuttings = await query(sql, params);
    
    const cuttingsWithItems = await Promise.all(
      cuttings.map(async (c) => {
        const items = await this.getCuttingItems(c.id);
        return { ...c, cuttingItems: items };
      })
    );

    return cuttingsWithItems;
  }

  static async findById(id) {
    const sql = 'SELECT * FROM cuttings WHERE id = ?';
    const cutting = await queryOne(sql, [id]);
    if (!cutting) return null;

    const items = await this.getCuttingItems(id);
    return new Cutting({ ...cutting, cuttingItems: items });
  }

  static async getCuttingItems(cuttingId) {
    const sql = 'SELECT * FROM cutting_items WHERE cuttingId = ?';
    return await query(sql, [cuttingId]);
  }

  async save() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      if (this.id) {
        const sql = `UPDATE cuttings SET 
          chalanNumber = ?, printingVendorId = ?, printingVendorName = ?,
          totalReturnedMeters = ?, totalCuttingMeters = ?, cuttingDate = ?,
          status = ?, notes = ?, updatedAt = NOW() WHERE id = ?`;
        await connection.execute(sql, [
          this.chalanNumber, this.printingVendorId, this.printingVendorName,
          this.totalReturnedMeters, this.totalCuttingMeters, this.cuttingDate,
          this.status, this.notes, this.id
        ]);
        await connection.execute('DELETE FROM cutting_items WHERE cuttingId = ?', [this.id]);
      } else {
        const sql = `INSERT INTO cuttings 
          (chalanNumber, printingVendorId, printingVendorName, totalReturnedMeters,
           totalCuttingMeters, cuttingDate, status, notes, createdBy) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await connection.execute(sql, [
          this.chalanNumber, this.printingVendorId, this.printingVendorName,
          this.totalReturnedMeters, this.totalCuttingMeters, this.cuttingDate,
          this.status, this.notes, this.createdBy
        ]);
        this.id = result.insertId;
      }

      if (this.cuttingItems && this.cuttingItems.length > 0) {
        for (const item of this.cuttingItems) {
          const itemSql = `INSERT INTO cutting_items 
            (cuttingId, lotNumber, takaNumber, returnedMeters, cuttingMeters,
             printingReturnId, printingReturnChalan, grayIssueId, grayIssueChalan) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
          await connection.execute(itemSql, [
            this.id, item.lotNumber, item.takaNumber, item.returnedMeters, item.cuttingMeters,
            item.printingReturnId, item.printingReturnChalan, item.grayIssueId, item.grayIssueChalan
          ]);
        }
      }

      await connection.commit();
      return this;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  toJSON() {
    return {
      _id: this.id,
      id: this.id,
      chalanNumber: this.chalanNumber,
      printingVendorId: this.printingVendorId,
      printingVendorName: this.printingVendorName,
      totalReturnedMeters: this.totalReturnedMeters,
      totalCuttingMeters: this.totalCuttingMeters,
      cuttingDate: this.cuttingDate,
      status: this.status,
      notes: this.notes,
      createdBy: this.createdBy,
      cuttingItems: this.cuttingItems
    };
  }
}

module.exports = Cutting;
