const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
require('dotenv').config();

const seedDatabase = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/textile_billing', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Clear existing data (optional - comment out if you want to keep existing data)
    // await User.deleteMany({});
    // await Vendor.deleteMany({});

    // Create Admin User
    const adminExists = await User.findOne({ email: 'admin@textile.com' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      const admin = new User({
        name: 'Admin User',
        email: 'admin@textile.com',
        password: hashedPassword,
        role: 'admin',
        isActive: true
      });
      await admin.save();
      console.log('✅ Admin user created: admin@textile.com / admin123');
    } else {
      console.log('ℹ️  Admin user already exists');
    }

    // Create Staff User
    const staffExists = await User.findOne({ email: 'staff@textile.com' });
    if (!staffExists) {
      const hashedPassword = await bcrypt.hash('staff123', 10);
      const staff = new User({
        name: 'Staff User',
        email: 'staff@textile.com',
        password: hashedPassword,
        role: 'staff',
        isActive: true
      });
      await staff.save();
      console.log('✅ Staff user created: staff@textile.com / staff123');
    } else {
      console.log('ℹ️  Staff user already exists');
    }

    // Create Sample Vendors
    const sampleGraySupplier = await Vendor.findOne({ name: 'ABC Textiles' });
    if (!sampleGraySupplier) {
      const graySupplier = new Vendor({
        name: 'ABC Textiles',
        type: 'gray_supplier',
        contactPerson: 'John Doe',
        phone: '+91 9876543210',
        email: 'abc@textiles.com',
        address: '123 Textile Street, Mumbai',
        gstNumber: 'GST123456789',
        isActive: true
      });
      await graySupplier.save();
      console.log('✅ Sample gray supplier created');
    }

    const samplePrintingVendor = await Vendor.findOne({ name: 'XYZ Printing' });
    if (!samplePrintingVendor) {
      const printingVendor = new Vendor({
        name: 'XYZ Printing',
        type: 'printing_vendor',
        contactPerson: 'Jane Smith',
        phone: '+91 9876543211',
        email: 'xyz@printing.com',
        address: '456 Print Avenue, Mumbai',
        printingRate: 25.50,
        isActive: true
      });
      await printingVendor.save();
      console.log('✅ Sample printing vendor created');
    }

    console.log('\n✅ Database seeding completed!');
    console.log('\nDefault Login Credentials:');
    console.log('Admin: admin@textile.com / admin123');
    console.log('Staff: staff@textile.com / staff123');
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();


