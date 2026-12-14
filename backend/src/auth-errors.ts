export function authFailure(code:unknown):{status:number;code:string;message:string}{
 switch(code){
  case 'auth/id-token-expired':return {status:401,code:'AUTH_EXPIRED',message:'Session expired. Please sign in again if refreshing fails.'};
  case 'auth/id-token-revoked':return {status:401,code:'AUTH_REVOKED',message:'Session revoked. Sign out and sign in again.'};
  case 'auth/user-disabled':return {status:403,code:'AUTH_DISABLED',message:'This account is disabled. Contact support.'};
  case 'auth/user-not-found':return {status:401,code:'AUTH_USER_MISSING',message:'Account not found. Sign in with an existing account.'};
  case 'auth/invalid-id-token':case 'auth/argument-error':case 'auth/invalid-argument':return {status:401,code:'AUTH_INVALID',message:'Firebase token rejected. Sign in again; if it persists, check the Firebase project and device clock.'};
  default:return {status:503,code:'AUTH_UNAVAILABLE',message:'Authentication service unavailable. Check the backend Firebase credentials, permissions and connection.'};
 }
}
