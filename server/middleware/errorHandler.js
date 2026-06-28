const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  console.error('Server error stack:', err);

  if (err.name === 'CastError') {
    error = new Error(`Resource not found with ID of ${err.value}`);
    error.statusCode = 404;
  }

  if (err.code === 11000) {
    error = new Error('Duplicate field value entered');
    error.statusCode = 400;
  }

  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = new Error(message);
    error.statusCode = 400;
  }

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || 'Internal Server Error'
  });
};

module.exports = errorHandler;
