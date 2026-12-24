const prisma = require('../utils/prisma');
const { getNextId } = require('../utils/idGenerator');
const { logActivity } = require('../utils/logger');
const { createNotification } = require('../utils/notificationHelper');

async function getBillings(req, res, next) {
  try {
    const {
      search = '',
      status = '',
      customerId = '',
      page = 1,
      limit = 20,
      sortField = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const where = {
      isArchived: false
    };

    if (customerId) {
      where.customerId = customerId;
    }

    if (status && ['PENDING', 'COMPLETED'].includes(status.toUpperCase())) {
      where.status = status.toUpperCase();
    }

    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { billingId: { contains: q } },
        { installationId: { contains: q } },
        { customerId: { contains: q } },
        { installation: { product: { contains: q } } },
        { installation: { customer: { name: { contains: q } } } },
        { installation: { customer: { phone: { contains: q } } } }
      ];
    }

    const [total, billings] = await Promise.all([
      prisma.billing.count({ where }),
      prisma.billing.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortField]: sortOrder.toLowerCase() === 'asc' ? 'asc' : 'desc' },
        include: {
          installation: {
            include: {
              customer: true
            }
          },
          payments: {
            orderBy: { paymentDate: 'desc' }
          }
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      data: billings,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    next(error);
  }
}

async function getBillingById(req, res, next) {
  try {
    const { id } = req.params;

    const billing = await prisma.billing.findFirst({
      where: {
        OR: [
          { billingId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        installation: {
          include: {
            customer: true
          }
        },
        payments: {
          orderBy: { paymentDate: 'desc' }
        }
      }
    });

    if (!billing || billing.isArchived) {
      return res.status(404).json({ success: false, message: 'Billing record not found.' });
    }

    return res.status(200).json({
      success: true,
      data: billing
    });
  } catch (error) {
    next(error);
  }
}

async function getBillingByInstallationId(req, res, next) {
  try {
    const { installationId } = req.params;

    const billing = await prisma.billing.findUnique({
      where: { installationId },
      include: {
        installation: {
          include: {
            customer: true
          }
        },
        payments: {
          orderBy: { paymentDate: 'desc' }
        }
      }
    });

    if (!billing || billing.isArchived) {
      // Check if installation exists to assist with prefilling
      const installation = await prisma.installation.findUnique({
        where: { installationId },
        include: { customer: true }
      });

      if (!installation) {
        return res.status(404).json({ success: false, message: 'Installation not found.' });
      }

      return res.status(200).json({
        success: true,
        exists: false,
        prefill: {
          installationId: installation.installationId,
          customerId: installation.customerId,
          customerName: installation.customer.name,
          customerPhone: installation.customer.phone,
          product: installation.product,
          model: installation.model,
          brand: installation.brand,
          serialNumber: installation.serialNumber
        }
      });
    }

    return res.status(200).json({
      success: true,
      exists: true,
      data: billing
    });
  } catch (error) {
    next(error);
  }
}

async function createBilling(req, res, next) {
  try {
    const {
      installationId,
      totalAmount,
      initialReceivedAmount = 0,
      paymentMethod = 'Cash',
      transactionRef = '',
      notes = ''
    } = req.body;

    if (!installationId || totalAmount === undefined) {
      return res.status(400).json({ success: false, message: 'Installation ID and Total Amount are required.' });
    }

    const total = parseFloat(totalAmount);
    const initialReceived = parseFloat(initialReceivedAmount || 0);

    if (isNaN(total) || total <= 0) {
      return res.status(400).json({ success: false, message: 'Total amount must be greater than zero.' });
    }

    if (isNaN(initialReceived) || initialReceived < 0) {
      return res.status(400).json({ success: false, message: 'Received amount cannot be negative.' });
    }

    if (initialReceived > total) {
      return res.status(400).json({ success: false, message: 'Initial received amount cannot exceed total amount.' });
    }

    // Verify installation exists and does not already have a billing record
    const installation = await prisma.installation.findUnique({
      where: { installationId },
      include: {
        customer: true,
        billing: true
      }
    });

    if (!installation) {
      return res.status(404).json({ success: false, message: 'Installation record not found.' });
    }

    if (installation.billing) {
      return res.status(409).json({
        success: false,
        message: `Billing record already exists for this installation (${installation.billing.billingId}). One installation can have exactly one billing record.`,
        existingBillingId: installation.billing.billingId
      });
    }

    const pending = total - initialReceived;
    const status = pending <= 0 ? 'COMPLETED' : 'PENDING';

    const billingId = await getNextId('billing', 'BILL', 'billingId');

    // Run creation in a database transaction
    const result = await prisma.$transaction(async (tx) => {
      const billing = await tx.billing.create({
        data: {
          billingId,
          installationId,
          customerId: installation.customerId,
          totalAmount: total,
          receivedAmount: initialReceived,
          pendingAmount: pending,
          status
        }
      });

      if (initialReceived > 0) {
        const paymentId = await getNextId('payment', 'PAY', 'paymentId');
        await tx.payment.create({
          data: {
            paymentId,
            billingId: billing.billingId,
            amount: initialReceived,
            paymentMethod: paymentMethod || 'Cash',
            transactionRef: transactionRef || null,
            notes: notes ? `Initial Payment: ${notes}` : 'Initial Payment'
          }
        });
      }

      return tx.billing.findUnique({
        where: { billingId: billing.billingId },
        include: {
          installation: {
            include: { customer: true }
          },
          payments: true
        }
      });
    });

    await logActivity({
      userId: req.user.userId,
      action: 'CREATE_BILLING',
      description: `Created billing record ${result.billingId} for installation ${installationId} (Total: ₹${total}, Received: ₹${initialReceived}).`,
      entityType: 'BILLING',
      entityId: result.billingId,
      ipAddress: req.ip
    });

    if (status === 'PENDING') {
      await createNotification({
        role: 'ADMIN',
        title: 'Payment Pending',
        message: `Outstanding balance of ₹${pending} on ${result.billingId} (${installation.customer.name}).`,
        type: 'PAYMENT',
        entityType: 'BILLING',
        entityId: result.billingId
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Billing record created successfully.',
      data: result
    });
  } catch (error) {
    next(error);
  }
}

async function addPayment(req, res, next) {
  try {
    const { id } = req.params;
    const { amount, paymentDate, paymentMethod = 'Cash', transactionRef = '', notes = '' } = req.body;

    const payAmount = parseFloat(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero.' });
    }

    const billing = await prisma.billing.findFirst({
      where: {
        OR: [
          { billingId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        installation: {
          include: { customer: true }
        }
      }
    });

    if (!billing || billing.isArchived) {
      return res.status(404).json({ success: false, message: 'Billing record not found.' });
    }

    const currentTotal = parseFloat(billing.totalAmount);
    const currentReceived = parseFloat(billing.receivedAmount);
    const remainingPending = currentTotal - currentReceived;

    if (payAmount > remainingPending) {
      return res.status(400).json({
        success: false,
        message: `Payment amount ₹${payAmount} exceeds the remaining pending balance of ₹${remainingPending.toFixed(2)}.`
      });
    }

    const newReceived = currentReceived + payAmount;
    const newPending = currentTotal - newReceived;
    const newStatus = newPending <= 0.001 ? 'COMPLETED' : 'PENDING';

    const paymentId = await getNextId('payment', 'PAY', 'paymentId');

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          paymentId,
          billingId: billing.billingId,
          amount: payAmount,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          paymentMethod: paymentMethod || 'Cash',
          transactionRef: transactionRef || null,
          notes: notes || null
        }
      });

      const updatedBilling = await tx.billing.update({
        where: { billingId: billing.billingId },
        data: {
          receivedAmount: newReceived,
          pendingAmount: newPending,
          status: newStatus
        },
        include: {
          installation: {
            include: { customer: true }
          },
          payments: {
            orderBy: { paymentDate: 'desc' }
          }
        }
      });

      return { payment, updatedBilling };
    });

    await logActivity({
      userId: req.user.userId,
      action: 'ADD_PAYMENT',
      description: `Recorded payment ₹${payAmount} on billing ${billing.billingId}. New balance: ₹${newPending}.`,
      entityType: 'PAYMENT',
      entityId: result.payment.paymentId,
      ipAddress: req.ip
    });

    await createNotification({
      role: 'ADMIN',
      title: 'Payment Received',
      message: `Received ₹${payAmount} on ${billing.billingId} (${billing.installation.customer.name}). Status: ${newStatus}.`,
      type: 'PAYMENT',
      entityType: 'BILLING',
      entityId: billing.billingId
    });

    return res.status(200).json({
      success: true,
      message: 'Payment recorded successfully.',
      data: result.updatedBilling
    });
  } catch (error) {
    next(error);
  }
}

async function deleteBilling(req, res, next) {
  try {
    const { id } = req.params;

    const billing = await prisma.billing.findFirst({
      where: {
        OR: [
          { billingId: id },
          { id: isNaN(parseInt(id, 10)) ? -1 : parseInt(id, 10) }
        ]
      },
      include: {
        payments: true
      }
    });

    if (!billing || billing.isArchived) {
      return res.status(404).json({ success: false, message: 'Billing record not found.' });
    }

    // Financial record protection & transaction safety
    const hasTransactions = billing.payments.length > 0 || parseFloat(billing.receivedAmount) > 0;

    await prisma.$transaction(async (tx) => {
      if (hasTransactions) {
        // Financial record protection rule: Preserve financial and audit transaction history by archiving
        await tx.billing.update({
          where: { billingId: billing.billingId },
          data: { isArchived: true }
        });
      } else {
        // Safe deletion in transaction: remove any zero/orphan payment relations then delete billing
        await tx.payment.deleteMany({
          where: { billingId: billing.billingId }
        });
        await tx.billing.delete({
          where: { billingId: billing.billingId }
        });
      }
    });

    await logActivity({
      userId: req.user.userId,
      action: hasTransactions ? 'ARCHIVE_BILLING' : 'DELETE_BILLING',
      description: hasTransactions
        ? `Archived billing record ${billing.billingId} to preserve financial transaction history.`
        : `Deleted empty billing record ${billing.billingId}.`,
      entityType: 'BILLING',
      entityId: billing.billingId,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      message: hasTransactions
        ? 'Billing has active financial transactions and has been safely archived.'
        : 'Billing record deleted successfully.',
      isArchived: hasTransactions
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getBillings,
  getBillingById,
  getBillingByInstallationId,
  createBilling,
  addPayment,
  deleteBilling
};

