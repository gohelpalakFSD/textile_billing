const { query, queryOne, insert, db } = require('../utils/dbHelpers');

class PrintingReturn {
  constructor(data) {
    this.id = data.id;
    this.billNumber = data.billNumber;
    this.chalanNumber = data.chalanNumber;
    this.grayIssueId = data.grayIssueId;
    this.grayIssueChalan = data.grayIssueChalan;
    this.printingVendorId = data.printingVendorId;
    this.printingVendorName = data.printingVendorName;
    this.totalIssuedMeters = data.totalIssuedMeters;
    this.totalReturnedMeters = data.totalReturnedMeters;
    this.totalWastage = data.totalWastage || 0;
    this.returnDate = data.returnDate;
    this.printingRate = data.printingRate;
    this.printingAmount = data.printingAmount;
    this.notes = data.notes;
    this.createdBy = data.createdBy;
    this.returnedLots = data.returnedLots || [];
  }

  static async find(queryParams = {}) {
    let sql = `SELECT pr.*, v.name as vendor_name 
               FROM printing_returns pr 
               LEFT JOIN vendors v ON pr.printingVendorId = v.id 
               WHERE 1=1`;
    const params = [];

    if (queryParams.printingVendorId) {
      sql += ' AND pr.printingVendorId = ?';
      params.push(queryParams.printingVendorId);
    }
    if (queryParams.grayIssueId) {
      sql += ' AND pr.grayIssueId = ?';
      params.push(queryParams.grayIssueId);
    }
    if (queryParams.returnDate) {
      if (queryParams.returnDate.$gte) {
        sql += ' AND pr.returnDate >= ?';
        params.push(queryParams.returnDate.$gte);
      }
      if (queryParams.returnDate.$lte) {
        sql += ' AND pr.returnDate <= ?';
        params.push(queryParams.returnDate.$lte);
      }
    }

    sql += ' ORDER BY pr.returnDate DESC';
    const returns = await query(sql, params);
    
    const returnsWithLots = await Promise.all(
      returns.map(async (r) => {
        const lots = await this.getLotsWithTakas(r.id);
        return { ...r, returnedLots: lots };
      })
    );

    return returnsWithLots;
  }

  static async findById(id) {
    const sql = 'SELECT * FROM printing_returns WHERE id = ?';
    const ret = await queryOne(sql, [id]);
    if (!ret) return null;

    const lots = await this.getLotsWithTakas(id);
    return new PrintingReturn({ ...ret, returnedLots: lots });
  }

  static async getLotsWithTakas(returnId) {
    const lotsSql = 'SELECT * FROM printing_return_lots WHERE printingReturnId = ?';
    const lots = await query(lotsSql, [returnId]);

    const lotsWithTakas = await Promise.all(
      lots.map(async (lot) => {
        const takasSql = 'SELECT * FROM printing_return_takas WHERE lotId = ?';
        const takas = await query(takasSql, [lot.id]);
        return { ...lot, returnedTakas: takas };
      })
    );

    return lotsWithTakas;
  }

  async save() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      if (this.id) {
        const sql = `UPDATE printing_returns SET 
          billNumber = ?, chalanNumber = ?, grayIssueId = ?, grayIssueChalan = ?,
          printingVendorId = ?, printingVendorName = ?, totalIssuedMeters = ?,
          totalReturnedMeters = ?, totalWastage = ?, returnDate = ?,
          printingRate = ?, printingAmount = ?, notes = ?, updatedAt = NOW()
          WHERE id = ?`;
        await connection.execute(sql, [
          this.billNumber, this.chalanNumber, this.grayIssueId, this.grayIssueChalan,
          this.printingVendorId, this.printingVendorName, this.totalIssuedMeters,
          this.totalReturnedMeters, this.totalWastage, this.returnDate,
          this.printingRate, this.printingAmount, this.notes, this.id
        ]);
        await connection.execute('DELETE FROM printing_return_takas WHERE lotId IN (SELECT id FROM printing_return_lots WHERE printingReturnId = ?)', [this.id]);
        await connection.execute('DELETE FROM printing_return_lots WHERE printingReturnId = ?', [this.id]);
      } else {
        const sql = `INSERT INTO printing_returns 
          (billNumber, chalanNumber, grayIssueId, grayIssueChalan, printingVendorId, 
           printingVendorName, totalIssuedMeters, totalReturnedMeters, totalWastage,
           returnDate, printingRate, printingAmount, notes, createdBy) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await connection.execute(sql, [
          this.billNumber, this.chalanNumber, this.grayIssueId, this.grayIssueChalan,
          this.printingVendorId, this.printingVendorName, this.totalIssuedMeters,
          this.totalReturnedMeters, this.totalWastage, this.returnDate,
          this.printingRate, this.printingAmount, this.notes, this.createdBy
        ]);
        this.id = result.insertId;
      }

      if (this.returnedLots && this.returnedLots.length > 0) {
        for (const lot of this.returnedLots) {
          const lotSql = `INSERT INTO printing_return_lots 
            (printingReturnId, lotNumber, totalIssuedMeters, totalReturnedMeters, 
             totalWastage, grayIssueId, grayIssueChalan) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`;
          const [lotResult] = await connection.execute(lotSql, [
            this.id, lot.lotNumber, lot.totalIssuedMeters, lot.totalReturnedMeters,
            lot.totalWastage || 0, lot.grayIssueId, lot.grayIssueChalan
          ]);
          const lotId = lotResult.insertId;

          if (lot.returnedTakas && lot.returnedTakas.length > 0) {
            for (const taka of lot.returnedTakas) {
              const takaSql = `INSERT INTO printing_return_takas 
                (lotId, takaNumber, issuedMeters, returnedMeters, wastage) 
                VALUES (?, ?, ?, ?, ?)`;
              await connection.execute(takaSql, [
                lotId, taka.takaNumber, taka.issuedMeters, taka.returnedMeters, taka.wastage || 0
              ]);
            }
          }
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
      billNumber: this.billNumber,
      chalanNumber: this.chalanNumber,
      grayIssueId: this.grayIssueId,
      grayIssueChalan: this.grayIssueChalan,
      printingVendorId: this.printingVendorId,
      printingVendorName: this.printingVendorName,
      totalIssuedMeters: this.totalIssuedMeters,
      totalReturnedMeters: this.totalReturnedMeters,
      totalWastage: this.totalWastage,
      returnDate: this.returnDate,
      printingRate: this.printingRate,
      printingAmount: this.printingAmount,
      notes: this.notes,
      createdBy: this.createdBy,
      returnedLots: this.returnedLots
    };
  }
}

module.exports = PrintingReturn;
