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

async function testSignup() {
  console.log('=== Testing Signup ===\n');

  // Test with a new email
  const signupData = JSON.stringify({
    email: 'newuser@example.com',
    password: 'password123',
    confirmPassword: 'password123',
    name: 'New User'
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

  try {
    const signupResponse = await makeRequest(signupOptions, signupData);
    console.log(`Signup Status: ${signupResponse.statusCode}`);
    console.log(`Signup Response: ${signupResponse.body}\n`);

    if (signupResponse.statusCode === 201) {
      console.log('=== Signup Success! ===');
      const signupResult = JSON.parse(signupResponse.body);
      console.log(`Token: ${signupResult.data.token}`);
      console.log(`User: ${JSON.stringify(signupResult.data.user)}`);
    } else {
      console.log('=== Signup Failed ===');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testSignup();
