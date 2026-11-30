export interface RazorpayPaymentResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  retry?: { enabled: boolean };
  handler: (response: RazorpayPaymentResponse) => void;
  modal?: { confirm_close?: boolean; ondismiss?: () => void };
}

interface RazorpayCheckoutInstance {
  open(): void;
  on(event: 'payment.failed', handler: (response: RazorpayFailureResponse) => void): void;
}

interface RazorpayCheckoutConstructor {
  new (options: RazorpayCheckoutOptions): RazorpayCheckoutInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayCheckoutConstructor;
  }
}

let checkoutScriptPromise: Promise<void> | null = null;

function loadRazorpayCheckout(): Promise<void> {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve();
  if (checkoutScriptPromise) return checkoutScriptPromise;

  const loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve();
      else reject(new Error('Razorpay checkout did not initialize.'));
    };
    script.onerror = () => reject(new Error('Unable to load Razorpay checkout.'));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    checkoutScriptPromise = null;
    throw error;
  });

  checkoutScriptPromise = loading;
  return loading;
}

export async function openRazorpayCheckout(options: {
  key: string;
  amount: number;
  currency: string;
  orderId: string;
  name: string;
  description?: string;
  customerName: string;
  phone: string;
  referenceId: string;
}): Promise<RazorpayPaymentResponse> {
  await loadRazorpayCheckout();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error('Razorpay checkout is unavailable.');

  return new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: options.key,
      amount: options.amount,
      currency: options.currency,
      name: options.name,
      description: options.description || 'BIKE SOS roadside dispatch fee',
      order_id: options.orderId,
      prefill: {
        name: options.customerName,
        contact: options.phone.replace(/\D/g, ''),
      },
      notes: { referenceId: options.referenceId },
      theme: { color: '#D92732' },
      retry: { enabled: true },
      handler: resolve,
      modal: {
        confirm_close: true,
        ondismiss: () => reject(new Error('Payment checkout was closed before completion.')),
      },
    });

    checkout.on('payment.failed', (response) => {
      reject(new Error(response.error?.description || response.error?.reason || 'Razorpay payment failed.'));
    });
    checkout.open();
  });
}
