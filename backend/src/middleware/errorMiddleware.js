function errorHandler(err, req, res, next) {
  console.error('Unhandled Server Error:', err);

  // Prisma unique constraint violation
  if (err.code === 'P2002') {
    const fields = err.meta?.target ? (Array.isArray(err.meta.target) ? err.meta.target.join(', ') : err.meta.target) : 'field';
    return res.status(409).json({
      success: false,
      message: `A record with this ${fields} already exists.`
    });
  }

  // Prisma record not found
  if (err.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'The requested record was not found.'
    });
  }

  // Prisma foreign key constraint violation
  if (err.code === 'P2003') {
    return res.status(400).json({
      success: false,
      message: 'Operation failed due to linked historical data dependency.'
    });
  }

  // Prisma database initialization or connection failure
  if (err.name === 'PrismaClientInitializationError' || err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P1001' || err.code === 'P1000' || err.code === 'P1017') {
      return res.status(503).json({
        success: false,
        message: 'Database connection failed. Please ensure MySQL service is running.'
      });
    }
  }

  const statusCode = err.status || err.statusCode || 500;
  const safeMessage = statusCode >= 500
    ? (err.userFriendlyMessage || 'An internal server error occurred. Please try again later.')
    : (err.message || 'Request failed.');

  return res.status(statusCode).json({
    success: false,
    message: safeMessage
  });
}

module.exports = {
  errorHandler
};
