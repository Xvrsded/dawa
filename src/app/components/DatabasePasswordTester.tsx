"use client";

import { useState } from 'react';

interface TestResult {
  password: string;
  success: boolean;
  message: string;
}

export default function DatabasePasswordTester() {
  const [isTesting, setIsTesting] = useState(false);
  const [results, setResults] = useState<TestResult[]>([]);
  const [customPassword, setCustomPassword] = useState('');

  const commonPasswords = ['', 'postgres', 'admin', 'password', 'root', '123456'];

  const testPassword = async (password: string): Promise<TestResult> => {
    try {
      const response = await fetch('/api/database/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      });
      
      const result = await response.json();
      
      return {
        password: password || '(empty)',
        success: result.success,
        message: result.message
      };
    } catch (error: any) {
      return {
        password: password || '(empty)',
        success: false,
        message: `Error: ${error.message}`
      };
    }
  };

  const testAllPasswords = async () => {
    setIsTesting(true);
    setResults([]);
    
    const passwordsToTest = [...commonPasswords];
    if (customPassword && !passwordsToTest.includes(customPassword)) {
      passwordsToTest.push(customPassword);
    }

    const testResults: TestResult[] = [];
    
    for (const password of passwordsToTest) {
      const result = await testPassword(password);
      testResults.push(result);
      setResults([...testResults]); // Update UI progressively
      
      // If successful, stop testing
      if (result.success) {
        break;
      }
    }
    
    setIsTesting(false);
  };

  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-white/20 animate-fade-in-up" style={{animationDelay: '1.6s'}}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-800 flex items-center">
          <svg className="w-5 h-5 mr-2 text-[#1283e3]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" clipRule="evenodd" />
            <path fillRule="evenodd" d="M4 5a2 2 0 012-2h8a2 2 0 012 2v6a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 1a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
          </svg>
          Database Password Tester
        </h3>
        <button
          onClick={testAllPasswords}
          disabled={isTesting}
          className="px-4 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isTesting ? 'Testing...' : 'Test Passwords'}
        </button>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          Custom Password (optional):
        </label>
        <input
          type="password"
          value={customPassword}
          onChange={(e) => setCustomPassword(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-[#1283e3] outline-none"
          placeholder="Enter your PostgreSQL password"
        />
      </div>

      {isTesting && (
        <div className="mb-4 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-center">
            <svg className="animate-spin h-5 w-5 text-[#1283e3] mr-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-blue-800">Testing common passwords...</span>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-semibold text-gray-800">Test Results:</h4>
          {results.map((result, index) => (
            <div
              key={index}
              className={`p-3 rounded-lg border-2 ${
                result.success
                  ? 'bg-green-50 border-green-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-3 ${
                    result.success ? 'bg-green-500' : 'bg-red-500'
                  }`}></div>
                  <span className="font-mono text-sm">
                    Password: <strong>{result.password}</strong>
                  </span>
                </div>
                <span className={`text-sm font-semibold ${
                  result.success ? 'text-green-800' : 'text-red-800'
                }`}>
                  {result.success ? 'SUCCESS' : 'FAILED'}
                </span>
              </div>
              <p className={`text-xs mt-1 ${
                result.success ? 'text-green-700' : 'text-red-700'
              }`}>
                {result.message}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-700">
          <strong>Note:</strong> This tool tests common PostgreSQL passwords. 
          If none work, you may need to reset your PostgreSQL password or check your PostgreSQL configuration.
        </p>
      </div>
    </div>
  );
}
