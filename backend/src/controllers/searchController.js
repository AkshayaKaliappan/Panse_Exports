const prisma = require('../utils/prisma');
const { getWarrantyStatus } = require('../utils/warrantyCalculator');

async function globalSearch(req, res, next) {
  try {
    const { q = '' } = req.query;
    const query = q.trim();

    if (!query) {
      return res.status(200).json({
        success: true,
        data: {
          customers: [],
          employees: [],
          installations: [],
          serviceRequests: [],
          followUps: [],
          billing: [],
          purchases: []
        }
      });
    }

    const isTechnician = req.user.role === 'TECHNICIAN';

    // Technicians are restricted: can only search assigned service requests & follow-ups
    if (isTechnician) {
      let technicianId = req.user.employeeId;
      if (!technicianId) {
        const emp = await prisma.employee.findFirst({
          where: {
            OR: [
              { name: req.user.fullName },
              { user: { userId: req.user.userId } }
            ]
          }
        });
        if (emp) technicianId = emp.employeeId;
      }

      const [serviceRequests, followUps] = await Promise.all([
        prisma.serviceRequest.findMany({
          where: {
            technicianId,
            isArchived: false,
            OR: [
              { serviceRequestId: { contains: query } },
              { issue: { contains: query } },
              { customer: { name: { contains: query } } },
              { customer: { phone: { contains: query } } },
              { customer: { city: { contains: query } } },
              { installation: { product: { contains: query } } },
              { installation: { model: { contains: query } } },
              { installation: { serialNumber: { contains: query } } }
            ]
          },
          take: 10,
          include: {
            customer: true,
            installation: true
          }
        }),
        prisma.followUp.findMany({
          where: {
            isCleared: false,
            serviceRequest: {
              technicianId,
              isArchived: false
            },
            OR: [
              { followUpId: { contains: query } },
              { serviceRequestId: { contains: query } },
              { notes: { contains: query } },
              { serviceRequest: { customer: { name: { contains: query } } } }
            ]
          },
          take: 10,
          include: {
            serviceRequest: {
              include: { customer: true, installation: true }
            }
          }
        })
      ]);

      return res.status(200).json({
        success: true,
        data: {
          customers: [],
          employees: [],
          installations: [],
          serviceRequests: serviceRequests.map((sr) => ({
            id: sr.serviceRequestId,
            title: `${sr.serviceRequestId} - ${sr.customer.name}`,
            subtitle: `${sr.installation?.product || 'Service Only'} | ${sr.issue.slice(0, 50)}`,
            status: sr.status,
            priority: sr.priority,
            link: `/service-requests`
          })),
          followUps: followUps.map((flw) => ({
            id: flw.followUpId,
            title: `Follow-up ${flw.followUpId} (SR: ${flw.serviceRequestId})`,
            subtitle: `${flw.serviceRequest.customer?.name} | ${flw.notes || 'Status: ' + flw.status}`,
            status: flw.status,
            link: `/follow-ups`
          })),
          billing: [],
          purchases: []
        }
      });
    }

    // Owner and Admin global search across all modules
    const upperQ = query.toUpperCase();
    const isRole = ['OWNER', 'ADMIN', 'TECHNICIAN'].includes(upperQ);
    const isPriority = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(upperQ);
    const isStatus = ['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(upperQ);

    const [
      customers,
      employees,
      installations,
      serviceRequests,
      followUps,
      billings,
      shops,
      purchaseItems
    ] = await Promise.all([
      prisma.customer.findMany({
        where: {
          isArchived: false,
          OR: [
            { customerId: { contains: query } },
            { name: { contains: query } },
            { phone: { contains: query } },
            { city: { contains: query } },
            { address: { contains: query } },
            { pincode: { contains: query } }
          ]
        },
        take: 8
      }),
      prisma.employee.findMany({
        where: {
          isArchived: false,
          OR: [
            { employeeId: { contains: query } },
            { name: { contains: query } },
            { phone: { contains: query } },
            ...(isRole ? [{ role: upperQ }] : [])
          ]
        },
        take: 8
      }),
      prisma.installation.findMany({
        where: {
          isArchived: false,
          OR: [
            { installationId: { contains: query } },
            { product: { contains: query } },
            { model: { contains: query } },
            { brand: { contains: query } },
            { serialNumber: { contains: query } },
            { purchasedFrom: { contains: query } },
            { customer: { name: { contains: query } } }
          ]
        },
        take: 8,
        include: { customer: true }
      }),
      prisma.serviceRequest.findMany({
        where: {
          isArchived: false,
          OR: [
            { serviceRequestId: { contains: query } },
            { issue: { contains: query } },
            { customer: { name: { contains: query } } },
            { customer: { phone: { contains: query } } },
            { customer: { city: { contains: query } } },
            { installation: { is: { product: { contains: query } } } },
            { installation: { is: { serialNumber: { contains: query } } } },
            { technician: { name: { contains: query } } },
            ...(isPriority ? [{ priority: upperQ }] : []),
            ...(isStatus ? [{ status: upperQ }] : [])
          ]
        },
        take: 8,
        include: {
          customer: true,
          installation: true,
          technician: true
        }
      }),
      prisma.followUp.findMany({
        where: {
          isCleared: false,
          serviceRequest: { isArchived: false },
          OR: [
            { followUpId: { contains: query } },
            { serviceRequestId: { contains: query } },
            { notes: { contains: query } },
            { serviceRequest: { customer: { name: { contains: query } } } }
          ]
        },
        take: 8,
        include: {
          serviceRequest: {
            include: { customer: true, installation: true }
          }
        }
      }),
      prisma.billing.findMany({
        where: {
          isArchived: false,
          OR: [
            { billingId: { contains: query } },
            { installationId: { contains: query } },
            { customerId: { contains: query } },
            { installation: { is: { product: { contains: query } } } },
            { installation: { is: { serialNumber: { contains: query } } } },
            { installation: { customer: { name: { contains: query } } } }
          ]
        },
        take: 8,
        include: {
          installation: {
            include: { customer: true }
          }
        }
      }),
      prisma.purchaseShop.findMany({
        where: {
          OR: [
            { shopId: { contains: query } },
            { name: { contains: query } },
            { phone: { contains: query } },
            { address: { contains: query } }
          ]
        },
        take: 6,
        include: { items: true }
      }),
      prisma.purchaseItem.findMany({
        where: {
          OR: [
            { itemId: { contains: query } },
            { productName: { contains: query } },
            { brand: { contains: query } },
            { model: { contains: query } },
            { shop: { name: { contains: query } } }
          ]
        },
        take: 6,
        include: { shop: true }
      })
    ]);

    // Format purchases combining matched shops & matched items
    const purchasesFormatted = [
      ...shops.map((s) => ({
        id: s.shopId,
        title: `Shop: ${s.name}`,
        subtitle: `${s.items.length} Products | ${s.phone || s.address || 'Vendor'}`,
        type: 'Shop',
        link: `/purchases`
      })),
      ...purchaseItems.map((pi) => ({
        id: pi.itemId,
        title: `${pi.productName} (${pi.brand} - ${pi.model})`,
        subtitle: `Shop: ${pi.shop?.name} | Qty: ${pi.quantity}`,
        type: 'Product',
        link: `/purchases`
      }))
    ];

    return res.status(200).json({
      success: true,
      data: {
        customers: customers.map((c) => ({
          id: c.customerId,
          title: c.name,
          subtitle: `${c.phone} | ${c.city}, ${c.pincode}`,
          extra: c.address,
          link: `/customers/${c.customerId}`
        })),
        employees: employees.map((e) => ({
          id: e.employeeId,
          title: e.name,
          subtitle: `${e.role} | ${e.phone}`,
          link: `/employees`
        })),
        installations: installations.map((i) => ({
          id: i.installationId,
          title: `${i.product} (${i.brand} - ${i.model})`,
          subtitle: `SN: ${i.serialNumber} | Customer: ${i.customer?.name} | Shop: ${i.purchasedFrom || 'N/A'}`,
          warranty: getWarrantyStatus(i.warrantyExpiryDate),
          link: `/installations`
        })),
        serviceRequests: serviceRequests.map((sr) => ({
          id: sr.serviceRequestId,
          title: `${sr.serviceRequestId} - ${sr.customer.name}`,
          subtitle: `${sr.installation?.product || 'Service Only'} | ${sr.issue.slice(0, 50)}`,
          status: sr.status,
          priority: sr.priority,
          technician: sr.technician ? sr.technician.name : 'Unassigned',
          link: `/service-requests`
        })),
        followUps: followUps.map((flw) => ({
          id: flw.followUpId,
          title: `Follow-up ${flw.followUpId} (SR: ${flw.serviceRequestId})`,
          subtitle: `${flw.serviceRequest.customer?.name} | ${flw.notes || 'Status: ' + flw.status}`,
          status: flw.status,
          link: `/follow-ups`
        })),
        billing: billings.map((b) => ({
          id: b.billingId,
          title: `${b.billingId} - ${b.installation?.customer?.name}`,
          subtitle: `Product: ${b.installation?.product} | Total: ₹${b.totalAmount} | Outstanding: ₹${b.pendingAmount}`,
          status: b.status,
          link: `/billing`
        })),
        purchases: purchasesFormatted
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  globalSearch
};
