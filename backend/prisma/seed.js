const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Panse Exports Management Portal database...');

  const passwordHash = await bcrypt.hash('Demo@123', 10);
  const ownerHash = await bcrypt.hash('Owner@123', 10);
  const techHash = await bcrypt.hash('Tech@123', 10);

  // 1. Ensure Settings
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      companyName: 'PANSE EXPORTS',
      email: 'info@panseexports.com',
      phone: '9876543210',
      address: 'Plot 45, MIDC Industrial Area, Bhosari',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411026',
      currency: 'INR',
      dateFormat: 'DD/MM/YYYY'
    }
  });

  // 2. Seed Employees
  const empOwner = await prisma.employee.upsert({
    where: { employeeId: 'EMP-0001' },
    update: {},
    create: {
      employeeId: 'EMP-0001',
      name: 'Pramod Panse',
      phone: '9822011223',
      role: 'OWNER'
    }
  });

  const empAdmin = await prisma.employee.upsert({
    where: { employeeId: 'EMP-0002' },
    update: {},
    create: {
      employeeId: 'EMP-0002',
      name: 'Rohan Deshmukh',
      phone: '9822044556',
      role: 'ADMIN'
    }
  });

  const empTech1 = await prisma.employee.upsert({
    where: { employeeId: 'EMP-0003' },
    update: {},
    create: {
      employeeId: 'EMP-0003',
      name: 'Suresh Patil',
      phone: '9822077889',
      role: 'TECHNICIAN'
    }
  });

  const empTech2 = await prisma.employee.upsert({
    where: { employeeId: 'EMP-0004' },
    update: {},
    create: {
      employeeId: 'EMP-0004',
      name: 'Amit Shinde',
      phone: '9822099001',
      role: 'TECHNICIAN'
    }
  });

  // 3. Seed Users
  // Production Owner
  await prisma.user.upsert({
    where: { userId: 'USR-0001' },
    update: {},
    create: {
      userId: 'USR-0001',
      username: 'owner',
      email: 'owner@panseexports.com',
      passwordHash: ownerHash,
      fullName: 'Pramod Panse',
      phone: '9822011223',
      role: 'OWNER',
      isActive: true,
      employeeId: empOwner.employeeId
    }
  });

  // Production Admin
  await prisma.user.upsert({
    where: { userId: 'USR-0002' },
    update: {},
    create: {
      userId: 'USR-0002',
      username: 'admin',
      email: 'admin@panseexports.com',
      passwordHash: passwordHash,
      fullName: 'Rohan Deshmukh',
      phone: '9822044556',
      role: 'ADMIN',
      isActive: true,
      employeeId: empAdmin.employeeId
    }
  });

  // Dedicated DEMO User (Role: ADMIN, Active, Fully featured)
  await prisma.user.upsert({
    where: { userId: 'USR-DEMO' },
    update: {},
    create: {
      userId: 'USR-DEMO',
      username: 'demouser',
      email: 'demo@panseexports.com',
      passwordHash: passwordHash,
      fullName: 'Panse Demo Administrator',
      phone: '9800011122',
      role: 'ADMIN',
      isActive: true
    }
  });

  // Technician User
  await prisma.user.upsert({
    where: { userId: 'USR-0003' },
    update: {},
    create: {
      userId: 'USR-0003',
      username: 'technician',
      email: 'tech@panseexports.com',
      passwordHash: techHash,
      fullName: 'Suresh Patil',
      phone: '9822077889',
      role: 'TECHNICIAN',
      isActive: true,
      employeeId: empTech1.employeeId
    }
  });

  // 4. Seed Representative Customers (Camera & Battery installations)
  const cust1 = await prisma.customer.upsert({
    where: { customerId: 'CUST-0001' },
    update: {},
    create: {
      customerId: 'CUST-0001',
      name: 'Aditi Sharma (Apex Logistics)',
      phone: '9823112233',
      city: 'Pune',
      address: 'Plot 12, Senapati Bapat Road, Shivajinagar',
      pincode: '411016'
    }
  });

  const cust2 = await prisma.customer.upsert({
    where: { customerId: 'CUST-0002' },
    update: {},
    create: {
      customerId: 'CUST-0002',
      name: 'Vikram Joshi (Joshi Polymers)',
      phone: '9823445566',
      city: 'Pimpri-Chinchwad',
      address: 'Sector 10, Near Tata Motors, PCMC',
      pincode: '411018'
    }
  });

  const cust3 = await prisma.customer.upsert({
    where: { customerId: 'CUST-0003' },
    update: {},
    create: {
      customerId: 'CUST-0003',
      name: 'Kavita Menon (Menon Tech Park)',
      phone: '9823778899',
      city: 'Pune',
      address: 'Tower B, Magarpatta City, Hadapsar',
      pincode: '411028'
    }
  });

  // 5. Seed Installations (Cameras and Batteries with active & expiring warranties)
  const now = new Date();

  // Active warranty (2 years warranty installed 6 months ago)
  const inst1Date = new Date();
  inst1Date.setMonth(now.getMonth() - 6);
  const inst1Expiry = new Date(inst1Date);
  inst1Expiry.setFullYear(inst1Expiry.getFullYear() + 2);

  const inst1 = await prisma.installation.upsert({
    where: { installationId: 'INST-0001' },
    update: {},
    create: {
      installationId: 'INST-0001',
      customerId: cust1.customerId,
      product: '4K IP Dome Surveillance Camera',
      model: 'DS-2CD2143G2-I',
      brand: 'Hikvision',
      serialNumber: 'SN-HKV-882910',
      installedDate: inst1Date,
      warrantyYears: 2,
      warrantyExpiryDate: inst1Expiry
    }
  });

  // Active battery installation
  const inst2Date = new Date();
  inst2Date.setMonth(now.getMonth() - 3);
  const inst2Expiry = new Date(inst2Date);
  inst2Expiry.setFullYear(inst2Expiry.getFullYear() + 3);

  const inst2 = await prisma.installation.upsert({
    where: { installationId: 'INST-0002' },
    update: {},
    create: {
      installationId: 'INST-0002',
      customerId: cust2.customerId,
      product: 'Lithium Ferro Phosphate Solar Battery 48V 100Ah',
      model: 'LFP-48100-PRO',
      brand: 'Exide Power',
      serialNumber: 'SN-EXD-551940',
      installedDate: inst2Date,
      warrantyYears: 3,
      warrantyExpiryDate: inst2Expiry
    }
  });

  // Expiring within 30 days installation
  const inst3Date = new Date();
  inst3Date.setFullYear(now.getFullYear() - 1);
  const inst3Expiry = new Date();
  inst3Expiry.setDate(now.getDate() + 15); // expires in 15 days

  const inst3 = await prisma.installation.upsert({
    where: { installationId: 'INST-0003' },
    update: {},
    create: {
      installationId: 'INST-0003',
      customerId: cust3.customerId,
      product: 'Outdoor PTZ Night-Vision Camera',
      model: 'DH-SD49225XA-HNR',
      brand: 'Dahua',
      serialNumber: 'SN-DHU-773120',
      installedDate: inst3Date,
      warrantyYears: 1,
      warrantyExpiryDate: inst3Expiry
    }
  });

  // 6. Seed Billings & Multiple Partial Payments (1 Installation = 1 Billing)
  // Billing 1: Total 45,000 | Received 30,000 | Pending 15,000 (Payment Pending)
  const bill1 = await prisma.billing.upsert({
    where: { installationId: inst1.installationId },
    update: {},
    create: {
      billingId: 'BILL-0001',
      installationId: inst1.installationId,
      customerId: cust1.customerId,
      totalAmount: 45000.00,
      receivedAmount: 30000.00,
      pendingAmount: 15000.00,
      status: 'PENDING'
    }
  });

  // Add payments for Billing 1
  await prisma.payment.upsert({
    where: { paymentId: 'PAY-0001' },
    update: {},
    create: {
      paymentId: 'PAY-0001',
      billingId: bill1.billingId,
      amount: 20000.00,
      paymentDate: inst1Date,
      paymentMethod: 'Bank Transfer',
      transactionRef: 'NEFT-88392019',
      notes: 'Initial advance payment on delivery'
    }
  });

  await prisma.payment.upsert({
    where: { paymentId: 'PAY-0002' },
    update: {},
    create: {
      paymentId: 'PAY-0002',
      billingId: bill1.billingId,
      amount: 10000.00,
      paymentDate: new Date(),
      paymentMethod: 'UPI',
      transactionRef: 'UPI-99482018',
      notes: 'Second milestone payment'
    }
  });

  // Billing 2: Total 85,000 | Received 85,000 | Completed
  const bill2 = await prisma.billing.upsert({
    where: { installationId: inst2.installationId },
    update: {},
    create: {
      billingId: 'BILL-0002',
      installationId: inst2.installationId,
      customerId: cust2.customerId,
      totalAmount: 85000.00,
      receivedAmount: 85000.00,
      pendingAmount: 0.00,
      status: 'COMPLETED'
    }
  });

  await prisma.payment.upsert({
    where: { paymentId: 'PAY-0003' },
    update: {},
    create: {
      paymentId: 'PAY-0003',
      billingId: bill2.billingId,
      amount: 85000.00,
      paymentDate: inst2Date,
      paymentMethod: 'Cheque',
      transactionRef: 'CHQ-449102',
      notes: 'Full payment cleared'
    }
  });

  // 7. Seed Service Requests & Associated Follow-ups
  const dueTomorrow = new Date();
  dueTomorrow.setDate(now.getDate() + 1);

  const dueYesterday = new Date();
  dueYesterday.setDate(now.getDate() - 2);

  // SR 1: Assigned to Suresh Patil (Tech 1), Pending
  const sr1 = await prisma.serviceRequest.upsert({
    where: { serviceRequestId: 'SR-0001' },
    update: {},
    create: {
      serviceRequestId: 'SR-0001',
      customerId: cust1.customerId,
      installationId: inst1.installationId,
      issue: 'Camera video feed stuttering during heavy rain and nighttime infrared mode.',
      priority: 'HIGH',
      technicianId: empTech1.employeeId,
      complaintDate: new Date(),
      dueDate: dueTomorrow,
      status: 'PENDING'
    }
  });

  await prisma.followUp.upsert({
    where: { followUpId: 'FLW-0001' },
    update: {},
    create: {
      followUpId: 'FLW-0001',
      serviceRequestId: sr1.serviceRequestId,
      status: 'PENDING',
      notes: 'Scheduled site inspection for RJ45 waterproof connector replacement.'
    }
  });

  // SR 2: Overdue Service Request (due yesterday)
  const sr2 = await prisma.serviceRequest.upsert({
    where: { serviceRequestId: 'SR-0002' },
    update: {},
    create: {
      serviceRequestId: 'SR-0002',
      customerId: cust3.customerId,
      installationId: inst3.installationId,
      issue: 'PTZ camera optical zoom motor calibrating intermittently on preset tours.',
      priority: 'URGENT',
      technicianId: empTech1.employeeId,
      complaintDate: dueYesterday,
      dueDate: dueYesterday,
      status: 'PENDING'
    }
  });

  await prisma.followUp.upsert({
    where: { followUpId: 'FLW-0002' },
    update: {},
    create: {
      followUpId: 'FLW-0002',
      serviceRequestId: sr2.serviceRequestId,
      status: 'PENDING',
      notes: 'Customer requested emergency visit. Firmware upgrade and motor check required.'
    }
  });

  // 8. Seed Notifications
  await prisma.notification.upsert({
    where: { notificationId: 'NOTIF-0001' },
    update: {},
    create: {
      notificationId: 'NOTIF-0001',
      role: 'ADMIN',
      title: 'Warranty Expiring Soon',
      message: `Warranty for ${inst3.product} (SN: ${inst3.serialNumber}) under ${cust3.name} expires in 15 days.`,
      type: 'WARRANTY_EXPIRY',
      entityType: 'INSTALLATION',
      entityId: inst3.installationId
    }
  });

  await prisma.notification.upsert({
    where: { notificationId: 'NOTIF-0002' },
    update: {},
    create: {
      notificationId: 'NOTIF-0002',
      role: 'TECHNICIAN',
      title: 'New Service Request Assigned',
      message: `You have been assigned to service request ${sr1.serviceRequestId} for ${cust1.name}. Due: ${dueTomorrow.toLocaleDateString()}.`,
      type: 'TECHNICIAN_ASSIGNMENT',
      entityType: 'SERVICE_REQUEST',
      entityId: sr1.serviceRequestId
    }
  });

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

