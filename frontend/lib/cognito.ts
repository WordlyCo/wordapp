/**
 * Amazon Cognito over plain HTTPS. These calls need no AWS keys: the client ID
 * only says which app is asking, and is safe to publish.
 */
const REGION = process.env.EXPO_PUBLIC_COGNITO_REGION;
const CLIENT_ID = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID;

export type Tokens = {
  accessToken: string;
  expiresIn: number;
  /** Only sent when signing in, not when refreshing. */
  refreshToken?: string;
};

const MESSAGES: Record<string, string> = {
  NotAuthorizedException: "Wrong email or password.",
  UserNotFoundException: "Wrong email or password.",
  UserNotConfirmedException: "Please verify your email first.",
  UsernameExistsException:
    "That email already has an account. Sign in instead.",
  CodeMismatchException: "That code isn't right. Check it and try again.",
  ExpiredCodeException: "That code has expired. Ask for a new one.",
  InvalidPasswordException:
    "Use at least 8 characters, with a capital letter, a small letter and a number.",
  LimitExceededException: "Too many tries. Wait a while and try again.",
  TooManyRequestsException: "Too many tries. Wait a while and try again.",
  TooManyFailedAttemptsException: "Too many tries. Wait a while and try again.",
  CodeDeliveryFailureException:
    "We couldn't send the email. Check the address and try again.",
};

export class CognitoError extends Error {
  constructor(readonly code: string) {
    super(MESSAGES[code] ?? "Something went wrong. Please try again.");
    this.name = "CognitoError";
  }
}

const call = async (action: string, body: object): Promise<any> => {
  let response: Response;
  try {
    response = await fetch(`https://cognito-idp.${REGION}.amazonaws.com/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
      },
      body: JSON.stringify({ ClientId: CLIENT_ID, ...body }),
    });
  } catch {
    throw new Error("Can't connect. Check your internet and try again.");
  }
  const text = await response.text();
  if (response.ok) return text ? JSON.parse(text) : {};

  let code = "";
  try {
    code = String(JSON.parse(text).__type).split("#").pop() ?? "";
  } catch {
    // Not JSON, for example an error page from a proxy.
  }
  throw new CognitoError(code);
};

const authenticate = async (
  AuthFlow: string,
  AuthParameters: Record<string, string>
): Promise<Tokens> => {
  const { AuthenticationResult: result } = await call("InitiateAuth", {
    AuthFlow,
    AuthParameters,
  });
  // Cognito can ask for another step (such as MFA); this app sets none up.
  if (!result) throw new CognitoError("UnsupportedChallenge");
  return {
    accessToken: result.AccessToken,
    expiresIn: result.ExpiresIn,
    refreshToken: result.RefreshToken,
  };
};

export const signIn = (email: string, password: string) =>
  authenticate("USER_PASSWORD_AUTH", { USERNAME: email, PASSWORD: password });

export const refresh = (refreshToken: string) =>
  authenticate("REFRESH_TOKEN_AUTH", { REFRESH_TOKEN: refreshToken });

export const signUp = (email: string, password: string) =>
  call("SignUp", {
    Username: email,
    Password: password,
    UserAttributes: [{ Name: "email", Value: email }],
  });

export const confirmSignUp = (email: string, code: string) =>
  call("ConfirmSignUp", { Username: email, ConfirmationCode: code });

export const resendCode = (email: string) =>
  call("ResendConfirmationCode", { Username: email });

export const forgotPassword = (email: string) =>
  call("ForgotPassword", { Username: email });

export const resetPassword = (email: string, code: string, password: string) =>
  call("ConfirmForgotPassword", {
    Username: email,
    ConfirmationCode: code,
    Password: password,
  });

export const revoke = (refreshToken: string) =>
  call("RevokeToken", { Token: refreshToken });
