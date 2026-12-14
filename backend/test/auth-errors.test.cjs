const {test}=require('node:test');const assert=require('node:assert/strict');const {authFailure}=require('../dist/auth-errors');
test('expired token is refreshable',()=>assert.deepEqual([authFailure('auth/id-token-expired').status,authFailure('auth/id-token-expired').code],[401,'AUTH_EXPIRED']));
test('revocation is not expiration',()=>assert.equal(authFailure('auth/id-token-revoked').code,'AUTH_REVOKED'));
test('disabled and deleted users remain denied',()=>{assert.equal(authFailure('auth/user-disabled').status,403);assert.equal(authFailure('auth/user-not-found').status,401)});
test('invalid token is distinguished',()=>assert.equal(authFailure('auth/argument-error').code,'AUTH_INVALID'));
test('credential, permission, network and unknown failures are not session expiry',()=>{for(const code of ['auth/invalid-credential','auth/insufficient-permission','auth/internal-error','app/network-error',undefined])assert.equal(authFailure(code).status,503)});
