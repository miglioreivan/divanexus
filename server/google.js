import { getVercelOidcToken } from '@vercel/oidc';
import { ExternalAccountClient } from 'google-auth-library';
import { FieldValue, Firestore } from '@google-cloud/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { reminderService } from '../functions/reminderService.js';

const projectId = 'divanetto-space';
const serviceAccount = 'divanexus-push@divanetto-space.iam.gserviceaccount.com';
const client = ExternalAccountClient.fromJSON({
    type: 'external_account',
    audience: '//iam.googleapis.com/projects/929101364514/locations/global/workloadIdentityPools/divanexus-vercel/providers/production',
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' + serviceAccount + ':generateAccessToken',
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
    scopes: ['https://www.googleapis.com/auth/cloud-platform']
});
const app = initializeApp({
    projectId,
    credential: {
        async getAccessToken() {
            const { token } = await client.getAccessToken();
            return { access_token: token, expires_in: Math.max(1, Math.floor((client.credentials.expiry_date - Date.now()) / 1000)) };
        }
    }
});
export const auth = getAuth(app);
const db = new Firestore({ projectId, authClient: client, preferRest: true });
export const reminders = reminderService(db, () => getMessaging(app), FieldValue);
