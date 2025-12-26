const { query, queryOne, insert, db } = require('../utils/dbHelpers');

class GrayIssue {
  constructor(data) {
    this.id = data.id;
    this.chalanNumber = data.chalanNumber;
    this.printingVendorId = data.printingVendorId;
    this.printingVendorName = data.printingVendorName;
    this.totalMeters = data.totalMeters;
    this.issueDate = data.issueDate;
    this.status = data.status || 'issued';
    this.notes = data.notes;
    this.createdBy = data.createdBy;
    this.issuedLots = data.issuedLots || [];
  }

  static async find(queryParams = {}) {
    let sql = `SELECT gi.*, v.name as vendor_name 
               FROM gray_issues gi 
               LEFT JOIN vendors v ON gi.printingVendorId = v.id 
               WHERE 1=1`;
    const params = [];

    if (queryParams.printingVendorId) {
      sql += ' AND gi.printingVendorId = ?';
      params.push(queryParams.printingVendorId);
    }
    if (queryParams.status) {
      sql += ' AND gi.status = ?';
      params.push(queryParams.status);
    }

    sql += ' ORDER BY gi.issueDate DESC';
    const issues = await query(sql, params);
    
    const issuesWithLots = await Promise.all(
      issues.map(async (i) => {
        const lots = await this.getLotsWithTakas(i.id);
        return { ...i, issuedLots: lots };
      })
    );

    return issuesWithLots;
  }

  static async findById(id) {
    const sql = 'SELECT * FROM gray_issues WHERE id = ?';
    const issue = await queryOne(sql, [id]);
    if (!issue) return null;

    const lots = await this.getLotsWithTakas(id);
    return new GrayIssue({ ...issue, issuedLots: lots });
  }

  static async getLotsWithTakas(issueId) {
    const lotsSql = 'SELECT * FROM gray_issue_lots WHERE grayIssueId = ?';
    const lots = await query(lotsSql, [issueId]);

    const lotsWithTakas = await Promise.all(
      lots.map(async (lot) => {
        const takasSql = 'SELECT * FROM gray_issue_takas WHERE lotId = ?';
        const takas = await query(takasSql, [lot.id]);
        return { ...lot, issuedTakas: takas };
      })
    );

    return lotsWithTakas;
  }

  async save() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      if (this.id) {
        const sql = `UPDATE gray_issues SET 
          chalanNumber = ?, printingVendorId = ?, printingVendorName = ?,
          totalMeters = ?, issueDate = ?, status = ?, notes = ?,
          updatedAt = NOW() WHERE id = ?`;
        await connection.execute(sql, [
          this.chalanNumber, this.printingVendorId, this.printingVendorName,
          this.totalMeters, this.issueDate, this.status, this.notes, this.id
        ]);
        await connection.execute('DELETE FROM gray_issue_takas WHERE lotId IN (SELECT id FROM gray_issue_lots WHERE grayIssueId = ?)', [this.id]);
        await connection.execute('DELETE FROM gray_issue_lots WHERE grayIssueId = ?', [this.id]);
      } else {
        const sql = `INSERT INTO gray_issues 
          (chalanNumber, printingVendorId, printingVendorName, totalMeters, issueDate, status, notes, createdBy) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await connection.execute(sql, [
          this.chalanNumber, this.printingVendorId, this.printingVendorName,
          this.totalMeters, this.issueDate, this.status, this.notes, this.createdBy
        ]);
        this.id = result.insertId;
      }

      if (this.issuedLots && this.issuedLots.length > 0) {
        for (const lot of this.issuedLots) {
          const lotSql = `INSERT INTO gray_issue_lots 
            (grayIssueId, lotNumber, totalIssuedMeters, rate, grayPurchaseId, grayPurchaseChalan) 
            VALUES (?, ?, ?, ?, ?, ?)`;
          const [lotResult] = await connection.execute(lotSql, [
            this.id, lot.lotNumber, lot.totalIssuedMeters, lot.rate,
            lot.grayPurchaseId, lot.grayPurchaseChalan
          ]);
          const lotId = lotResult.insertId;

          if (lot.issuedTakas && lot.issuedTakas.length > 0) {
            for (const taka of lot.issuedTakas) {
              const takaSql = `INSERT INTO gray_issue_takas (lotId, takaNumber, issuedMeters) VALUES (?, ?, ?)`;
              await connection.execute(takaSql, [lotId, taka.takaNumber, taka.issuedMeters]);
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
      chalanNumber: this.chalanNumber,
      printingVendorId: this.printingVendorId,
      printingVendorName: this.printingVendorName,
      totalMeters: this.totalMeters,
      issueDate: this.issueDate,
      status: this.status,
      notes: this.notes,
      createdBy: this.createdBy,
      issuedLots: this.issuedLots
    };
  }
}

module.exports = GrayIssue;
