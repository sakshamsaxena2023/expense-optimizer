const IORedis = require('ioredis');

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

const getRedisConnectionOptions = () => {
  const isTls = redisUrl.startsWith('rediss://');
  const options = {
    maxRetriesPerRequest: null, // Essential for BullMQ
  };

  if (isTls) {
    options.tls = {
      rejectUnauthorized: false
    };
  }

  return options;
};

// Create a singleton instance for general caching/redis tasks
let redisClient = null;

try {
  redisClient = new IORedis(redisUrl, getRedisConnectionOptions());
  
  redisClient.on('connect', () => {
    console.log('Redis connected successfully.');
  });

  redisClient.on('error', (err) => {
    console.error('Redis Client Error:', err.message);
  });
} catch (error) {
  console.error('Failed to initialize Redis connection:', error.message);
}

module.exports = {
  redisClient,
  redisUrl,
  getRedisConnectionOptions
};
