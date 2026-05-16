/**
 * Kafka Integration Test Example
 * 
 * This script demonstrates how to test the Kafka integration
 * for order processing using the implemented API endpoints.
 * 
 * Prerequisites:
 * 1. Kafka must be running (docker-compose up -d)
 * 2. The microservice server must be running (npm start)
 * 
 * Run with: node examples/testKafka.js
 */

const http = require('http');

const BASE_URL = 'localhost:3000';

/**
 * Helper function to make HTTP requests
 */
function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      port: 3000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch (error) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

/**
 * Test 1: Create a new order
 */
async function testCreateOrder() {
  console.log('\n📦 Test 1: Creating a new order...');
  
  const orderData = {
    customerId: 'customer-' + Date.now(),
    items: [
      {
        productId: 'prod-1',
        name: 'Laptop',
        quantity: 1,
        price: 999.99
      },
      {
        productId: 'prod-2',
        name: 'Mouse',
        quantity: 2,
        price: 29.99
      }
    ],
    totalAmount: 1059.97
  };

  const result = await makeRequest('POST', '/api/orders', orderData);
  
  if (result.status === 201 && result.data.success) {
    console.log('✅ Order created successfully!');
    console.log('   Order ID:', result.data.data.orderId);
    console.log('   Status:', result.data.data.status);
    console.log('   Total: $', result.data.data.totalAmount);
    return result.data.data.orderId;
  } else {
    console.log('❌ Failed to create order:', result.data);
    return null;
  }
}

/**
 * Test 2: Get all orders
 */
async function testGetAllOrders() {
  console.log('\n📋 Test 2: Getting all orders...');
  
  const result = await makeRequest('GET', '/api/orders');
  
  if (result.status === 200 && result.data.success) {
    console.log('✅ Orders retrieved successfully!');
    console.log('   Total orders:', result.data.count);
    result.data.data.forEach((order, index) => {
      console.log(`   ${index + 1}. ${order.orderId} - ${order.status}`);
    });
    return result.data.data;
  } else {
    console.log('❌ Failed to get orders:', result.data);
    return [];
  }
}

/**
 * Test 3: Get specific order
 */
async function testGetOrder(orderId) {
  console.log('\n🔍 Test 3: Getting specific order:', orderId);
  
  const result = await makeRequest('GET', `/api/orders/${orderId}`);
  
  if (result.status === 200 && result.data.success) {
    console.log('✅ Order retrieved successfully!');
    console.log('   Order ID:', result.data.data.orderId);
    console.log('   Status:', result.data.data.status);
    console.log('   Items:', result.data.data.items.length);
    return result.data.data;
  } else {
    console.log('❌ Failed to get order:', result.data);
    return null;
  }
}

/**
 * Test 4: Process order (simulate status updates)
 */
async function testProcessOrder(orderId) {
  console.log('\n⚙️  Test 4: Processing order through status updates...');
  
  const statuses = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
  
  for (const status of statuses) {
    console.log(`\n   Updating status to: ${status}...`);
    
    const result = await makeRequest('POST', '/api/orders/process', {
      orderId,
      status
    });
    
    if (result.status === 200 && result.data.success) {
      console.log(`   ✅ Status updated to ${status}`);
      // Wait a bit to see the consumer processing
      await new Promise(resolve => setTimeout(resolve, 1000));
    } else {
      console.log(`   ❌ Failed to update status to ${status}:`, result.data);
    }
  }
  
  console.log('\n   ✅ Order processing completed!');
}

/**
 * Test 5: Create and cancel an order
 */
async function testCancelOrder() {
  console.log('\n❌ Test 5: Creating and cancelling an order...');
  
  // Create order
  const orderData = {
    customerId: 'customer-' + Date.now(),
    items: [
      {
        productId: 'prod-3',
        name: 'Headphones',
        quantity: 1,
        price: 149.99
      }
    ],
    totalAmount: 149.99
  };
  
  const createResult = await makeRequest('POST', '/api/orders', orderData);
  
  if (createResult.status === 201 && createResult.data.success) {
    const orderId = createResult.data.orderId;
    console.log('   Order created:', orderId);
    
    // Cancel order
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const cancelResult = await makeRequest('PUT', '/api/orders/cancel', {
      orderId
    });
    
    if (cancelResult.status === 200 && cancelResult.data.success) {
      console.log('   ✅ Order cancellation request sent!');
      return orderId;
    } else {
      console.log('   ❌ Failed to cancel order:', cancelResult.data);
    }
  } else {
    console.log('   ❌ Failed to create order:', createResult.data);
  }
  
  return null;
}

/**
 * Test 6: Simulate high-volume order processing
 */
async function testHighVolumeOrders() {
  console.log('\n🚀 Test 6: Simulating high-volume order processing...');
  
  const numberOfOrders = 5;
  const orderIds = [];
  
  console.log(`   Creating ${numberOfOrders} orders...`);
  
  for (let i = 0; i < numberOfOrders; i++) {
    const orderData = {
      customerId: 'customer-bulk-' + i,
      items: [
        {
          productId: 'prod-bulk-' + i,
          name: 'Product ' + i,
          quantity: i + 1,
          price: 10.99 * (i + 1)
        }
      ],
      totalAmount: 10.99 * (i + 1) * (i + 1)
    };
    
    const result = await makeRequest('POST', '/api/orders', orderData);
    
    if (result.status === 201 && result.data.success) {
      orderIds.push(result.data.data.orderId);
      console.log(`   ✓ Order ${i + 1}/${numberOfOrders} created: ${result.data.data.orderId}`);
    }
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log(`\n   ✅ ${orderIds.length} orders created successfully!`);
  console.log('   Process some orders to see Kafka in action...');
  
  // Process a few orders
  for (let i = 0; i < 3 && i < orderIds.length; i++) {
    await makeRequest('POST', '/api/orders/process', {
      orderId: orderIds[i],
      status: 'PAID'
    });
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('   ✅ High-volume test completed!');
}

/**
 * Main test runner
 */
async function runTests() {
  console.log('========================================');
  console.log('   Kafka Integration Test Suite');
  console.log('========================================');
  console.log('Server:', BASE_URL);
  console.log('Timestamp:', new Date().toISOString());
  
  try {
    // Test 1: Create order
    const orderId = await testCreateOrder();
    
    if (orderId) {
      // Test 2: Get all orders
      await testGetAllOrders();
      
      // Test 3: Get specific order
      await testGetOrder(orderId);
      
      // Test 4: Process order
      await testProcessOrder(orderId);
      
      // Test 5: Cancel order
      await testCancelOrder();
    }
    
    // Test 6: High volume
    await testHighVolumeOrders();
    
    // Final check: Get all orders
    console.log('\n📊 Final check: Getting all orders...');
    await testGetAllOrders();
    
    console.log('\n========================================');
    console.log('   ✅ All tests completed!');
    console.log('========================================');
    console.log('\n💡 Tips:');
    console.log('   - Check the server console for Kafka messages');
    console.log('   - Visit http://localhost:8080 for Kafka UI');
    console.log('   - Topics: orders-topic, order-updates-topic');
    console.log('   - Watch the consumer processing messages in real-time');
    
  } catch (error) {
    console.error('\n❌ Test suite failed:', error.message);
    console.error('\nMake sure:');
    console.log('   1. Kafka is running: docker-compose up -d');
    console.log('   2. Server is running: npm start');
    console.log('   3. Server is accessible on port 3000');
    process.exit(1);
  }
}

// Run the tests
runTests();