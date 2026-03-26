const http = require('http');

// Helper function to make HTTP requests
function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body: data });
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

// Test create product API
async function testCreateProduct() {
  try {
    console.log('=== Testing Create Product ===\n');
    
    // Register a new user
    const signupData = JSON.stringify({
      email: `test${Date.now()}@example.com`,
      password: 'password123',
      confirmPassword: 'password123',
      name: 'Test User'
    });

    const signupOptions = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/auth/signup',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(signupData)
      }
    };

    const signupResponse = await makeRequest(signupOptions, signupData);
    console.log(`Signup Status: ${signupResponse.statusCode}`);
    console.log(`Signup Response: ${signupResponse.body}`);

    const signupResult = JSON.parse(signupResponse.body);
    if (!signupResult.success) {
      throw new Error('Signup failed');
    }

    const token = signupResult.data.token;
    console.log('Signup successful, got token\n');
    
    // Create product data
    const productData = JSON.stringify({
      title: '测试商品',
      description: '这是一个测试商品',
      price: '9',
      category: 'books',
      condition: 'new',
      tradeMethod: 'face',
      images: JSON.stringify(['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&h=400&fit=crop'])
    });

    const createOptions = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/products',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'Content-Length': Buffer.byteLength(productData)
      }
    };

    const createResponse = await makeRequest(createOptions, productData);
    console.log(`Create Product Status: ${createResponse.statusCode}`);
    console.log(`Create Product Response: ${createResponse.body}`);

    const createResult = JSON.parse(createResponse.body);
    if (createResult.success) {
      console.log('\n=== Create Product Success! ===');
    } else {
      console.log('\n=== Create Product Failed ===');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testCreateProduct();
