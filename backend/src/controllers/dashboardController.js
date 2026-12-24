const prisma = require('../utils/prisma');
const { getWarrantyStatus } = require('../utils/warrantyCalculator');

async function getDashboardData(req, res, next) {
  try {
    const userRole = req.user.role;
    const now = new Date();
    const thirtyDaysAhead = new Date();
    thirtyDaysAhead.setDate(thirtyDaysAhead.getDate() + 30);

    // If Technician, return Technician Dashboard data
    if (userRole === 'TECHNICIAN') {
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

      const myServiceRequests = await prisma.serviceRequest.findMany({
        where: {
          technicianId,
          isArchived: false
        },
        include: {
          customer: true,
          installation: true,
          followUps: {
            orderBy: { createdAt: 'desc' }
          }
        },
        orderBy: { dueDate: 'asc' }
      });

      const totalAssigned = myServiceRequests.length;
      const pendingTasks = myServiceRequests.filter(sr => sr.status === 'PENDING' || sr.status === 'IN_PROGRESS');
      const completedTasks = myServiceRequests.filter(sr => sr.status === 'COMPLETED');
      const overdueTasks = pendingTasks.filter(sr => new Date(sr.dueDate) < now);

      const upcomingDueDates = pendingTasks
        .filter(sr => new Date(sr.dueDate) >= now)
        .slice(0, 5);

      const assignedServiceRequests = myServiceRequests.map(sr => ({
        serviceRequestId: sr.serviceRequestId,
        customerId: sr.customerId,
        customerName: sr.customer?.name,
        customerPhone: sr.customer?.phone,
        customerCity: sr.customer?.city,
        customerAddress: sr.customer?.address,
        installationId: sr.installationId,
        product: sr.installation?.product || null,
        brand: sr.installation?.brand || null,
        model: sr.installation?.model || null,
        serialNumber: sr.installation?.serialNumber || null,
        purchasedFrom: sr.installation?.purchasedFrom || '',
        installedDate: sr.installation?.installedDate || null,
        warrantyMonths: sr.installation?.warrantyMonths ?? null,
        warrantyExpiryDate: sr.installation?.warrantyExpiryDate || null,
        warrantyStatus: sr.installation ? getWarrantyStatus(sr.installation.warrantyExpiryDate) : null,
        issue: sr.issue,
        priority: sr.priority,
        complaintDate: sr.complaintDate,
        dueDate: sr.dueDate,
        status: sr.status,
        completionReview: sr.completionReview,
        completedAt: sr.completedAt,
        completedById: sr.completedById,
        completedByName: sr.completedByName,
        isOverdue: (sr.status === 'PENDING' || sr.status === 'IN_PROGRESS') && new Date(sr.dueDate) < now,
        followUps: sr.followUps
      }));

      const myFollowUps = [];
      myServiceRequests.forEach(sr => {
        if (sr.followUps && sr.followUps.length > 0) {
          sr.followUps
            .filter(flw => !flw.isCleared)
            .forEach(flw => {
              myFollowUps.push({
                followUpId: flw.followUpId,
                serviceRequestId: sr.serviceRequestId,
                customerName: sr.customer.name,
                customerPhone: sr.customer.phone,
                customerAddress: sr.customer.address,
                customerCity: sr.customer.city,
                product: sr.installation?.product || null,
                brand: sr.installation?.brand || null,
                model: sr.installation?.model || null,
                serialNumber: sr.installation?.serialNumber || null,
                purchasedFrom: sr.installation?.purchasedFrom || '',
                issue: sr.issue,
                priority: sr.priority,
                dueDate: sr.dueDate,
                status: flw.status,
                completionReview: sr.completionReview,
                completedAt: sr.completedAt,
                completedByName: sr.completedByName,
                isOverdue: flw.status === 'PENDING' && new Date(sr.dueDate) < now,
                notes: flw.notes,
                lastUpdatedBy: flw.lastUpdatedBy,
                lastUpdatedAt: flw.lastUpdatedAt
              });
            });
        }
      });

      return res.status(200).json({
        success: true,
        type: 'TECHNICIAN',
        data: {
          stats: {
            totalAssigned,
            pending: pendingTasks.length,
            completed: completedTasks.length,
            overdue: overdueTasks.length
          },
          assignedServiceRequests,
          upcomingDueDates,
          followUps: myFollowUps
        }
      });
    }

    // Owner / Admin Dashboard
    const [
      totalCustomers,
      totalInstallations,
      activeWarranties,
      expiredWarranties,
      expiringSoonWarranties,
      serviceRequests,
      pendingFollowUps,
      completedFollowUps,
      billingAggregates,
      paymentAggregates,
      technicians,
      recentActivities
    ] = await Promise.all([
      prisma.customer.count({ where: { isArchived: false } }),
      prisma.installation.count({ where: { isArchived: false } }),
      prisma.installation.count({
        where: {
          isArchived: false,
          warrantyExpiryDate: { gt: now }
        }
      }),
      prisma.installation.count({
        where: {
          isArchived: false,
          warrantyExpiryDate: { lte: now }
        }
      }),
      prisma.installation.count({
        where: {
          isArchived: false,
          warrantyExpiryDate: {
            gt: now,
            lte: thirtyDaysAhead
          }
        }
      }),
      prisma.serviceRequest.findMany({
        where: { isArchived: false },
        select: {
          id: true,
          serviceRequestId: true,
          status: true,
          dueDate: true,
          createdAt: true
        }
      }),
      prisma.followUp.count({
        where: {
          status: 'PENDING',
          isCleared: false,
          serviceRequest: { isArchived: false }
        }
      }),
      prisma.followUp.count({
        where: {
          status: 'COMPLETED',
          isCleared: false,
          serviceRequest: { isArchived: false }
        }
      }),
      prisma.billing.aggregate({
        where: { isArchived: false },
        _sum: {
          totalAmount: true,
          receivedAmount: true,
          pendingAmount: true
        },
        _count: {
          billingId: true
        }
      }),
      prisma.payment.aggregate({
        where: {
          billing: { isArchived: false }
        },
        _sum: {
          amount: true
        }
      }),
      prisma.employee.findMany({
        where: { role: 'TECHNICIAN', isArchived: false },
        include: {
          serviceRequests: {
            where: { isArchived: false },
            select: {
              status: true,
              dueDate: true
            }
          }
        }
      }),
      prisma.activityLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              fullName: true,
              role: true
            }
          }
        }
      })
    ]);

    // Service Overview calculations
    const srPending = serviceRequests.filter(s => s.status === 'PENDING').length;
    const srInProgress = serviceRequests.filter(s => s.status === 'IN_PROGRESS').length;
    const srCompleted = serviceRequests.filter(s => s.status === 'COMPLETED').length;
    const srOverdue = serviceRequests.filter(
      s => (s.status === 'PENDING' || s.status === 'IN_PROGRESS') && new Date(s.dueDate) < now
    ).length;

    // Financial totals: strictly excluding deleted/archived billing records and their payments
    const totalBilled = Number(billingAggregates._sum.totalAmount || 0);
    const totalReceived = Number(
      paymentAggregates._sum.amount !== null
        ? paymentAggregates._sum.amount
        : (billingAggregates._sum.receivedAmount || 0)
    );
    const totalOutstanding = Math.max(0, totalBilled - totalReceived);

    // Technician performance overview
    const technicianOverview = technicians.map(tech => {
      const assigned = tech.serviceRequests;
      const p = assigned.filter(sr => sr.status === 'PENDING' || sr.status === 'IN_PROGRESS').length;
      const c = assigned.filter(sr => sr.status === 'COMPLETED').length;
      const o = assigned.filter(
        sr => (sr.status === 'PENDING' || sr.status === 'IN_PROGRESS') && new Date(sr.dueDate) < now
      ).length;

      return {
        employeeId: tech.employeeId,
        name: tech.name,
        phone: tech.phone,
        totalAssigned: assigned.length,
        pending: p,
        completed: c,
        overdue: o
      };
    });

    // Monthly revenue data for chart
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);

    const payments = await prisma.payment.findMany({
      where: {
        paymentDate: { gte: sixMonthsAgo },
        billing: { isArchived: false }
      },
      select: {
        amount: true,
        paymentDate: true
      }
    });

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenueMap = {};

    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      monthlyRevenueMap[key] = 0;
    }

    payments.forEach(p => {
      const pDate = new Date(p.paymentDate);
      const key = `${monthNames[pDate.getMonth()]} ${pDate.getFullYear()}`;
      if (monthlyRevenueMap[key] !== undefined) {
        monthlyRevenueMap[key] += Number(p.amount);
      }
    });

    const monthlyRevenueChart = Object.keys(monthlyRevenueMap).map(month => ({
      month,
      revenue: monthlyRevenueMap[month]
    }));

    return res.status(200).json({
      success: true,
      type: 'ADMIN',
      data: {
        overviewCards: {
          totalCustomers,
          totalInstallations,
          activeWarranties,
          expiredWarranties,
          openServiceRequests: srPending + srInProgress,
          pendingFollowUps,
          overdueFollowUps: srOverdue,
          pendingPayments: totalOutstanding
        },
        serviceOverview: {
          pending: srPending,
          inProgress: srInProgress,
          completed: srCompleted,
          overdue: srOverdue
        },
        warrantyOverview: {
          active: activeWarranties,
          expired: expiredWarranties,
          expiringSoon: expiringSoonWarranties
        },
        financialOverview: {
          totalBilled,
          totalReceived,
          totalOutstanding,
          monthlyRevenue: monthlyRevenueChart
        },
        technicianOverview,
        recentActivities
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboardData
};

