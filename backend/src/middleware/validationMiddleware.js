function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const data = source === 'query' ? req.query : (source === 'params' ? req.params : req.body);
      const parsed = schema.parse(data);
      if (source === 'body') req.body = parsed;
      if (source === 'query') req.query = parsed;
      if (source === 'params') req.params = parsed;
      next();
    } catch (error) {
      if (error.errors) {
        const errorMessages = error.errors.map(err => `${err.path.join('.')}: ${err.message}`).join(', ');
        return res.status(400).json({
          success: false,
          message: `Validation error: ${errorMessages}`,
          errors: error.errors
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Invalid request data format.'
      });
    }
  };
}

module.exports = {
  validate
};

