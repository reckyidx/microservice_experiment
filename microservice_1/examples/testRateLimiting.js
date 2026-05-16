/**
 * Rate Limiting Test Examples
 * This file demonstrates how to test the rate limiting implementation
 */

const axios = require('axios');
const { SlidingWindowRateLimiter } = require('../lib/rateLimiters/algorithms');
const Redis = require('../lib/redis');

// Configuration
const BASE_URL = 'http://localhost:3000';

/**
 * Example 1: Test Rate Limiting with HTTP Requests
 */
async function testRateLimitingWithRequests() {
  console.log('=== Testing Rate Limiting with HTTP Requests ===\n');

  const maxRequests = 10;
  let successCount = 0;
  let rateLimitedCount = 0;

  for (let i = 1; i <= maxRequests + 2; i++) {
    try {
      const response = await axios.get(`${BASE_URL}/api/data`);
      
      successCount++;
      
      console.log(`Request ${i}: ✅ Success`);
      console.log(`  Status: ${response.status}`);
      console.log(`  Rate Limit Headers:`);
      console.log(`    - Limit: ${response.headers['x-ratelimit-limit']}`);
      console.log(`    - Remaining: ${response.headers['x-ratelimit-remaining']}`);
      console.log(`    - Reset: ${response.headers['x-ratelimit-reset']}`);
      
    } catch (error) {
      if (error.response?.status === 429) {
        rateLimitedCount++;
        console.log(`Request ${i}: ⛔ Rate Limited`);
        console.log(`  Status: ${error.response.status}`);
        console.log(`  Message: ${error.response.data.message}`);
        console.log(`  Retry After: ${error.response.headers['retry-after']}s`);
      } else {
        console.log(`Request ${i}: ❌ Error - ${error.message}`);
      }
    }
    console.log('');
  }

  console.log(`Summary: ${successCount} successful, ${rateLimitedCount} rate limited\n`);
}

/**
 * Example 2: Test Login Rate Limiting (Brute Force Protection)
 */
async function testLoginRateLimiting() {
  console.log('=== Testing Login Rate Limiting (Brute Force Protection) ===\n');

  const maxAttempts = 7;
  let successCount = 0;
  let rateLimitedCount = 0;

  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const response = await axios.post(`${BASE_URL}/login`, {
        username: 'test',
        password: 'test'
      });

      successCount++;
      console.log(`Attempt ${i}: ✅ ${response.status}`);
      
    } catch (error) {
      if (error.response?.status === 429) {
        rateLimitedCount++;
        console.log(`Attempt ${i}: ⛔ Rate Limited`);
        console.log(`  Message: ${error.response.data.message}`);
        console.log(`  Retry After: ${error.response.headers['retry-after']}s`);
      } else if (error.response?.status === 401) {
        console.log(`Attempt ${i}: ❌ Invalid credentials (expected)`);
      } else {
        console.log(`Attempt ${i}: ❌ Error - ${error.message}`);
      }
    }
    console.log('');
  }

  console.log(`Summary: ${successCount} successful, ${rateLimitedCount} rate limited\n`);
}

/**
 * Example 3: Test Sliding Window Algorithm Directly
 */
async function testSlidingWindowAlgorithm() {
  console.log('=== Testing Sliding Window Algorithm Directly ===\n');

  try {
    await Redis.start();
    console.log('✅ Redis connected\n');
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    return;
  }

  const limiter = new SlidingWindowRateLimiter(Redis);
  const testKey = 'test:sliding:window:user:123';
  const limit = 5;
  const windowMs = 10000;

  console.log(`Configuration:`);
  console.log(`  Key: ${testKey}`);
  console.log(`  Limit: ${limit} requests`);
  console.log(`  Window: ${windowMs / 1000} seconds\n`);

  // Test 1: Make requests within limit
  console.log('Test 1: Making requests within limit...');
  for (let i = 1; i <= limit; i++) {
    const result = await limiter.check(testKey, limit, windowMs);
    console.log(`  Request ${i}: ${result.allowed ? '✅ Allowed' : '⛔ Blocked'}, Remaining: ${result.remaining}`);
  }

  // Test 2: Exceed limit
  console.log('\nTest 2: Exceeding limit...');
  const result = await limiter.check(testKey, limit, windowMs);
  console.log(`  Request ${limit + 1}: ${result.allowed ? '✅ Allowed' : '⛔ Blocked'}, Current: ${result.currentCount}`);

  // Test 3: Wait and try again
  console.log('\nTest 3: Waiting 6 seconds for window to slide...');
  await new Promise(resolve => setTimeout(resolve, 6000));

  const result2 = await limiter.check(testKey, limit, windowMs);
  console.log(`  Request after wait: ${result2.allowed ? '✅ Allowed' : '⛔ Blocked'}, Current: ${result2.currentCount}`);

  // Cleanup
  await limiter.reset(testKey);
  console.log('\n✅ Test completed, key reset\n');
}

/**
 * Example 4: Test Different Rate Limiting Algorithms
 */
async function testAllAlgorithms() {
  console.log('=== Testing All Rate Limiting Algorithms ===\n');

  const { FixedWindowRateLimiter, TokenBucketRateLimiter, LeakyBucketRateLimiter, SlidingLogRateLimiter } = require('../lib/rateLimiters/algorithms');

  try {
    await Redis.start();
    console.log('✅ Redis connected\n');
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    return;
  }

  const algorithms = [
    { name: 'Fixed Window', instance: new FixedWindowRateLimiter(Redis) },
    { name: 'Token Bucket', instance: new TokenBucketRateLimiter(Redis) },
    { name: 'Leaky Bucket', instance: new LeakyBucketRateLimiter(Redis) },
    { name: 'Sliding Log', instance: new SlidingLogRateLimiter(Redis) },
  ];

  const testKey = 'test:algorithms:user:456';
  const limit = 5;
  const windowMs = 60000;

  for (const algorithm of algorithms) {
    console.log(`--- ${algorithm.name} Algorithm ---`);
    
    let allowed = 0;
    let blocked = 0;

    for (let i = 1; i <= 7; i++) {
      let result;
      
      // Token bucket and leaky bucket have different parameters
      if (algorithm.name === 'Token Bucket') {
        result = await algorithm.instance.check(testKey + ':tokenbucket', limit, limit / 60);
      } else if (algorithm.name === 'Leaky Bucket') {
        result = await algorithm.instance.check(testKey + ':leakybucket', limit, limit / 60);
      } else {
        result = await algorithm.instance.check(testKey + ':' + algorithm.name.toLowerCase().replace(' ', ''), limit, windowMs);
      }

      if (result.allowed) {
        allowed++;
        console.log(`  Request ${i}: ✅ Allowed, Remaining: ${result.remaining}`);
      } else {
        blocked++;
        console.log(`  Request ${i}: ⛔ Blocked, Retry after: ${result.retryAfter || 'N/A'}s`);
      }
    }

    console.log(`  Summary: ${allowed} allowed, ${blocked} blocked\n`);
  }

  console.log('✅ All algorithms tested\n');
}

/**
 * Example 5: Test with Exponential Backoff
 */
async function testWithExponentialBackoff() {
  console.log('=== Testing Rate Limiting with Exponential Backoff ===\n');

  const maxRetries = 5;
  let attempt = 1;
  let success = false;

  while (attempt <= maxRetries && !success) {
    try {
      console.log(`Attempt ${attempt}/${maxRetries}...`);
      const response = await axios.get(`${BASE_URL}/api/data`);
      console.log(`✅ Success! Status: ${response.status}`);
      success = true;
    } catch (error) {
      if (error.response?.status === 429) {
        const retryAfter = parseInt(error.response.headers['retry-after']) || 1;
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        
        console.log(`⛔ Rate limited. Retrying after ${delay}ms...`);
        
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      } else {
        console.error(`❌ Error: ${error.message}`);
        break;
      }
    }
    attempt++;
  }

  if (!success) {
    console.log('❌ Failed after all retries\n');
  }
}

/**
 * Main function to run all tests
 */
async function runAllTests() {
  console.log('╔════════════════════════════════════════════════════════╗\n');
  console.log('   Rate Limiting Test Suite\n');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  // Run tests
  await testSlidingWindowAlgorithm();
  await testAllAlgorithms();
  
  console.log('Note: HTTP request tests require the server to be running.');
  console.log('Start the server with: npm start\n');
  
  // Uncomment these to test with actual HTTP requests
  // await testRateLimitingWithRequests();
  // await testLoginRateLimiting();
  // await testWithExponentialBackoff();
  
  console.log('╔════════════════════════════════════════════════════════╗\n');
  console.log('   Tests completed!\n');
  console.log('╚════════════════════════════════════════════════════════╝');
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  testRateLimitingWithRequests,
  testLoginRateLimiting,
  testSlidingWindowAlgorithm,
  testAllAlgorithms,
  testWithExponentialBackoff,
};
