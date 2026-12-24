const ExcelJS = require('exceljs');
const prisma = require('../utils/prisma');
const { getWarrantyStatus } = require('../utils/warrantyCalculator');

async function getReportData(req, res, next) {
  try {
    const { type, startDate, endDate, search = '' } = req.query;

    const start = startDate ? new Date(startDate) : new Date('2020-01-01');
    const end = endDate ? new Date(endDate) : new Date('2099-12-31');
    const now = new Date();

    let data = [];
    let title = '';

    switch (type) {
      case 'customers': {
        title = 'Customer Report';
        data = await prisma.customer.findMany({
          where: {
            isArchived: false,
            createdAt: { gte: start, lte: end },
            OR: search ? [
              { name: { contains: search } },
              { phone: { contains: search } },
              { city: { contains: search } }
            ] : undefined
          },
          include: {
            _count: {
              select: { installations: true, serviceRequests: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        });
        break;
      }

      case 'installations': {
        title = 'Installation Report';
        const list = await prisma.installation.findMany({
          where: {
            isArchived: false,
            installedDate: { gte: start, lte: end },
            OR: search ? [
              { product: { contains: search } },
              { model: { contains: search } },
              { serialNumber: { contains: search } },
              { customer: { name: { contains: search } } }
            ] : undefined
          },
          include: { customer: true, billing: true },
          orderBy: { installedDate: 'desc' }
        });
        data = list.map(item => ({
          ...item,
          warrantyStatus: getWarrantyStatus(item.warrantyExpiryDate)
        }));
        break;
      }

      case 'active-warranty': {
        title = 'Active Warranty Report';
        const list = await prisma.installation.findMany({
          where: {
            isArchived: false,
            warrantyExpiryDate: { gt: now },
            installedDate: { gte: start, lte: end },
            OR: search ? [
              { product: { contains: search } },
              { serialNumber: { contains: search } },
              { customer: { name: { contains: search } } }
            ] : undefined
          },
          include: { customer: true },
          orderBy: { warrantyExpiryDate: 'asc' }
        });
        data = list.map(item => ({ ...item, warrantyStatus: 'Active' }));
        break;
      }

      case 'expired-warranty': {
        title = 'Expired Warranty Report';
        const list = await prisma.installation.findMany({
          where: {
            isArchived: false,
            warrantyExpiryDate: { lte: now },
            installedDate: { gte: start, lte: end },
            OR: search ? [
              { product: { contains: search } },
              { serialNumber: { contains: search } },
              { customer: { name: { contains: search } } }
            ] : undefined
          },
          include: { customer: true },
          orderBy: { warrantyExpiryDate: 'desc' }
        });
        data = list.map(item => ({ ...item, warrantyStatus: 'Expired' }));
        break;
      }

      case 'service-requests': {
        title = 'Service Requests Report';
        data = await prisma.serviceRequest.findMany({
          where: {
            isArchived: false,
            complaintDate: { gte: start, lte: end },
            OR: search ? [
              { serviceRequestId: { contains: search } },
              { issue: { contains: search } },
              { customer: { name: { contains: search } } }
            ] : undefined
          },
          include: { customer: true, installation: true, technician: true },
          orderBy: { complaintDate: 'desc' }
        });
        break;
      }

      case 'technician-performance': {
        title = 'Technician Performance Report';
        const technicians = await prisma.employee.findMany({
          where: { role: 'TECHNICIAN', isArchived: false },
          include: {
            serviceRequests: {
              where: {
                isArchived: false,
                createdAt: { gte: start, lte: end }
              }
            }
          }
        });
        data = technicians.map(tech => {
          const reqs = tech.serviceRequests;
          const completed = reqs.filter(r => r.status === 'COMPLETED').length;
          const pending = reqs.filter(r => r.status === 'PENDING' || r.status === 'IN_PROGRESS').length;
          const overdue = reqs.filter(r => (r.status === 'PENDING' || r.status === 'IN_PROGRESS') && new Date(r.dueDate) < now).length;
          const completionRate = reqs.length > 0 ? ((completed / reqs.length) * 100).toFixed(1) + '%' : 'N/A';
          return {
            employeeId: tech.employeeId,
            name: tech.name,
            phone: tech.phone,
            totalAssigned: reqs.length,
            completed,
            pending,
            overdue,
            completionRate
          };
        });
        break;
      }

      case 'pending-service': {
        title = 'Pending Service Report';
        data = await prisma.serviceRequest.findMany({
          where: {
            isArchived: false,
            status: { in: ['PENDING', 'IN_PROGRESS'] },
            complaintDate: { gte: start, lte: end }
          },
          include: { customer: true, installation: true, technician: true },
          orderBy: { dueDate: 'asc' }
        });
        break;
      }

      case 'overdue-service': {
        title = 'Overdue Service Report';
        data = await prisma.serviceRequest.findMany({
          where: {
            isArchived: false,
            status: { in: ['PENDING', 'IN_PROGRESS'] },
            dueDate: { lt: now }
          },
          include: { customer: true, installation: true, technician: true },
          orderBy: { dueDate: 'asc' }
        });
        break;
      }

      case 'billing': {
        title = 'Billing Report';
        data = await prisma.billing.findMany({
          where: {
            isArchived: false,
            createdAt: { gte: start, lte: end }
          },
          include: {
            installation: { include: { customer: true } },
            payments: true
          },
          orderBy: { createdAt: 'desc' }
        });
        break;
      }

      case 'payment-collection': {
        title = 'Payment Collection Report';
        data = await prisma.payment.findMany({
          where: {
            paymentDate: { gte: start, lte: end }
          },
          include: {
            billing: {
              include: {
                installation: { include: { customer: true } }
              }
            }
          },
          orderBy: { paymentDate: 'desc' }
        });
        break;
      }

      case 'outstanding-balance': {
        title = 'Outstanding Balance Report';
        data = await prisma.billing.findMany({
          where: {
            isArchived: false,
            pendingAmount: { gt: 0 }
          },
          include: {
            installation: { include: { customer: true } }
          },
          orderBy: { pendingAmount: 'desc' }
        });
        break;
      }

      default:
        return res.status(400).json({ success: false, message: 'Invalid report type requested.' });
    }

    return res.status(200).json({
      success: true,
      title,
      type,
      count: data.length,
      data
    });
  } catch (error) {
    next(error);
  }
}

async function exportReportExcel(req, res, next) {
  try {
    const { type, startDate, endDate } = req.query;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Panse Exports Management Portal';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Report');

    // Fetch report data
    const reqMock = { query: { type, startDate, endDate } };
    let reportTitle = 'Panse Exports Report';
    let rows = [];

    // Let's build rows based on type
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date('2020-01-01');
    const end = endDate ? new Date(endDate) : new Date('2099-12-31');

    if (type === 'customers') {
      reportTitle = 'Customers Report';
      worksheet.columns = [
        { header: 'Customer ID', key: 'customerId', width: 15 },
        { header: 'Name', key: 'name', width: 25 },
        { header: 'Phone', key: 'phone', width: 15 },
        { header: 'City', key: 'city', width: 18 },
        { header: 'Address', key: 'address', width: 35 },
        { header: 'Pincode', key: 'pincode', width: 12 },
        { header: 'Created Date', key: 'createdAt', width: 18 }
      ];
      const items = await prisma.customer.findMany({
        where: { isArchived: false, createdAt: { gte: start, lte: end } }
      });
      items.forEach(c => {
        worksheet.addRow({
          customerId: c.customerId,
          name: c.name,
          phone: c.phone,
          city: c.city,
          address: c.address,
          pincode: c.pincode,
          createdAt: new Date(c.createdAt).toLocaleDateString()
        });
      });
    } else if (type === 'billing' || type === 'outstanding-balance') {
      reportTitle = 'Billing & Outstanding Report';
      worksheet.columns = [
        { header: 'Billing ID', key: 'billingId', width: 15 },
        { header: 'Customer', key: 'customer', width: 25 },
        { header: 'Product', key: 'product', width: 20 },
        { header: 'Total (INR)', key: 'total', width: 15 },
        { header: 'Received (INR)', key: 'received', width: 15 },
        { header: 'Outstanding (INR)', key: 'pending', width: 15 },
        { header: 'Status', key: 'status', width: 15 }
      ];
      const where = { isArchived: false };
      if (type === 'outstanding-balance') where.pendingAmount = { gt: 0 };
      const items = await prisma.billing.findMany({
        where,
        include: { installation: { include: { customer: true } } }
      });
      items.forEach(b => {
        worksheet.addRow({
          billingId: b.billingId,
          customer: b.installation?.customer?.name || 'N/A',
          product: b.installation?.product || 'N/A',
          total: Number(b.totalAmount),
          received: Number(b.receivedAmount),
          pending: Number(b.pendingAmount),
          status: b.status
        });
      });
    } else {
      // General service requests / installations
      worksheet.columns = [
        { header: 'ID', key: 'id', width: 15 },
        { header: 'Customer', key: 'customer', width: 25 },
        { header: 'Product / Issue', key: 'detail', width: 30 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Date', key: 'date', width: 18 }
      ];
      const items = await prisma.serviceRequest.findMany({
        where: { isArchived: false },
        include: { customer: true, installation: true }
      });
      items.forEach(sr => {
        worksheet.addRow({
          id: sr.serviceRequestId,
          customer: sr.customer.name,
          detail: `${sr.installation?.product || 'Service Only'}: ${sr.issue.slice(0, 30)}`,
          status: sr.status,
          date: new Date(sr.complaintDate).toLocaleDateString()
        });
      });
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${type || 'report'}-${Date.now()}.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getReportData,
  exportReportExcel
};

