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

async function testAuth() {
  console.log('=== Testing Authentication ===\n');

  // 1. Register a user
  console.log('1. Registering user...');
  const registerData = JSON.stringify({
    email: 'test@example.com',
    password: 'password123',
    confirmPassword: 'password123',
    name: 'Test User'
  });

  const registerOptions = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/auth/signup',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(registerData)
    }
  };

  try {
    const registerResponse = await makeRequest(registerOptions, registerData);
    console.log(`Register Status: ${registerResponse.statusCode}`);
    console.log(`Register Response: ${registerResponse.body}\n`);

    // 2. Login with the registered user
    console.log('2. Logging in...');
    const loginData = JSON.stringify({
      email: 'test@example.com',
      password: 'password123'
    });

    const loginOptions = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(loginData)
      }
    };

    const loginResponse = await makeRequest(loginOptions, loginData);
    console.log(`Login Status: ${loginResponse.statusCode}`);
    console.log(`Login Response: ${loginResponse.body}\n`);

    if (loginResponse.statusCode === 200) {
      const loginResult = JSON.parse(loginResponse.body);
      if (loginResult.success) {
        console.log('=== Login Success! ===');
        console.log(`Token: ${loginResult.data.token}`);
        console.log(`User: ${JSON.stringify(loginResult.data.user)}`);
      }
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testAuth();
