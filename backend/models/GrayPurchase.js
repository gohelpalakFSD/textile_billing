const { query, queryOne, insert, db } = require('../utils/dbHelpers');

class GrayPurchase {
  constructor(data) {
    this.id = data.id;
    this.billNumber = data.billNumber;
    this.chalanNumber = data.chalanNumber;
    this.supplierId = data.supplierId;
    this.supplierName = data.supplierName;
    this.totalMeters = data.totalMeters;
    this.totalAmount = data.totalAmount;
    this.purchaseDate = data.purchaseDate;
    this.notes = data.notes;
    this.createdBy = data.createdBy;
    this.lots = data.lots || [];
  }

  // Find all purchases
  static async find(queryParams = {}) {
    let sql = `SELECT gp.*, v.name as supplier_name, v.contactPerson, v.phone 
               FROM gray_purchases gp 
               LEFT JOIN vendors v ON gp.supplierId = v.id 
               WHERE 1=1`;
    const params = [];

    if (queryParams.supplierId) {
      sql += ' AND gp.supplierId = ?';
      params.push(queryParams.supplierId);
    }

    if (queryParams.purchaseDate) {
      if (queryParams.purchaseDate.$gte) {
        sql += ' AND gp.purchaseDate >= ?';
        params.push(queryParams.purchaseDate.$gte);
      }
      if (queryParams.purchaseDate.$lte) {
        sql += ' AND gp.purchaseDate <= ?';
        params.push(queryParams.purchaseDate.$lte);
      }
    }

    sql += ' ORDER BY gp.purchaseDate DESC';

    const purchases = await query(sql, params);
    
    // Load lots and takas for each purchase
    const purchasesWithLots = await Promise.all(
      purchases.map(async (p) => {
        const lots = await this.getLotsWithTakas(p.id);
        return { ...p, lots };
      })
    );

    return purchasesWithLots;
  }

  // Find by ID
  static async findById(id) {
    const sql = `SELECT gp.*, v.name as supplier_name, v.contactPerson, v.phone 
                 FROM gray_purchases gp 
                 LEFT JOIN vendors v ON gp.supplierId = v.id 
                 WHERE gp.id = ?`;
    const purchase = await queryOne(sql, [id]);
    
    if (!purchase) return null;

    const lots = await this.getLotsWithTakas(id);
    return new GrayPurchase({ ...purchase, lots });
  }

  // Get lots with takas for a purchase
  static async getLotsWithTakas(purchaseId) {
    const lotsSql = 'SELECT * FROM gray_purchase_lots WHERE grayPurchaseId = ?';
    const lots = await query(lotsSql, [purchaseId]);

    const lotsWithTakas = await Promise.all(
      lots.map(async (lot) => {
        const takasSql = 'SELECT * FROM gray_purchase_takas WHERE lotId = ?';
        const takas = await query(takasSql, [lot.id]);
        return { ...lot, takas };
      })
    );

    return lotsWithTakas;
  }

  // Save purchase (insert or update)
  async save() {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      if (this.id) {
        // Update existing purchase
        const sql = `UPDATE gray_purchases SET 
          billNumber = ?, chalanNumber = ?, supplierId = ?, supplierName = ?,
          totalMeters = ?, totalAmount = ?, purchaseDate = ?, notes = ?,
          updatedAt = NOW()
          WHERE id = ?`;
        await connection.execute(sql, [
          this.billNumber, this.chalanNumber, this.supplierId, this.supplierName,
          this.totalMeters, this.totalAmount, this.purchaseDate, this.notes,
          this.id
        ]);

        // Delete existing lots and takas
        await connection.execute('DELETE FROM gray_purchase_takas WHERE lotId IN (SELECT id FROM gray_purchase_lots WHERE grayPurchaseId = ?)', [this.id]);
        await connection.execute('DELETE FROM gray_purchase_lots WHERE grayPurchaseId = ?', [this.id]);
      } else {
        // Insert new purchase
        const sql = `INSERT INTO gray_purchases 
          (billNumber, chalanNumber, supplierId, supplierName, totalMeters, totalAmount, purchaseDate, notes, createdBy) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await connection.execute(sql, [
          this.billNumber, this.chalanNumber, this.supplierId, this.supplierName,
          this.totalMeters, this.totalAmount, this.purchaseDate, this.notes, this.createdBy
        ]);
        this.id = result.insertId;
      }

      // Insert lots and takas
      if (this.lots && this.lots.length > 0) {
        for (const lot of this.lots) {
          const lotSql = `INSERT INTO gray_purchase_lots 
            (grayPurchaseId, lotNumber, totalTaka, totalMeters, rate) 
            VALUES (?, ?, ?, ?, ?)`;
          const [lotResult] = await connection.execute(lotSql, [
            this.id, lot.lotNumber, lot.totalTaka, lot.totalMeters, lot.rate
          ]);
          const lotId = lotResult.insertId;

          // Insert takas
          if (lot.takas && lot.takas.length > 0) {
            for (const taka of lot.takas) {
              const takaSql = `INSERT INTO gray_purchase_takas (lotId, takaNumber, meters) VALUES (?, ?, ?)`;
              await connection.execute(takaSql, [lotId, taka.takaNumber, taka.meters]);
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

  // Convert to JSON
  toJSON() {
    return {
      _id: this.id,
      id: this.id,
      billNumber: this.billNumber,
      chalanNumber: this.chalanNumber,
      supplierId: this.supplierId,
      supplierName: this.supplierName,
      totalMeters: this.totalMeters,
      totalAmount: this.totalAmount,
      purchaseDate: this.purchaseDate,
      notes: this.notes,
      createdBy: this.createdBy,
      lots: this.lots,
      supplierId: this.supplierId ? {
        _id: this.supplierId,
        id: this.supplierId,
        name: this.supplierName
      } : null
    };
  }
}

module.exports = GrayPurchase;
