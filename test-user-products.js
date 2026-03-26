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

// Test user products API
async function testUserProducts() {
  try {
    console.log('=== Testing User Products ===\n');
    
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

    const signupResult = JSON.parse(signupResponse.body);
    if (!signupResult.success) {
      throw new Error('Signup failed');
    }

    const token = signupResult.data.token;
    console.log('Signup successful, got token\n');
    
    // Create a product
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

    const createResult = JSON.parse(createResponse.body);
    if (!createResult.success) {
      throw new Error('Create product failed');
    }

    console.log('Product created successfully\n');
    
    // Get user's products
    const getOptions = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/products/my',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    };

    const getResponse = await makeRequest(getOptions);
    console.log(`Get User Products Status: ${getResponse.statusCode}`);
    console.log(`Get User Products Response: ${getResponse.body}`);

    const getResult = JSON.parse(getResponse.body);
    if (getResult.success) {
      console.log(`\n=== User has ${getResult.data.length} products ===`);
      getResult.data.forEach((product, index) => {
        console.log(`Product ${index + 1}: ${product.product.title} (Status: ${product.product.status})`);
      });
    } else {
      console.log('\n=== Failed to get user products ===');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testUserProducts();
