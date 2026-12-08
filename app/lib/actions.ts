'use server';

import postgres from 'postgres';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { signIn } from '@/auth';
import { AuthError } from 'next-auth';
import { z } from 'zod';

const connectionString = process.env.POSTGRES_URL;
const sql = connectionString
  ? postgres(connectionString, {
      ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : 'require',
    })
  : null;

const InvoiceSchema = z.object({
  customerId: z
    .string({ invalid_type_error: 'Please select a customer.' })
    .uuid('Please select a customer.'),
  amount: z
    .coerce
    .number()
    .gt(0, { message: 'Please enter an amount greater than $0.' })
    .finite()
    .max(21474836.47)
    .refine(
      (amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-8,
      'Amount must have no more than two decimal places.',
    ),
  status: z.enum(['pending', 'paid'], {
    invalid_type_error: 'Please select an invoice status.',
  }),
});

const InvoiceIdSchema = z.string().uuid();
export type State = {
  errors?: {
    customerId?: string[];
    amount?: string[];
    status?: string[];
  };
  message?: string | null;
};

export async function authenticate(
  _previousState: string | undefined,
  formData: FormData,
) {
  try {
    await signIn('credentials', formData);
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === 'CredentialsSignin') {
        return 'Invalid credentials.';
      }

      return 'Something went wrong.';
    }

    throw error;
  }
}

function revalidateInvoicePages() {
  revalidatePath('/dashboard/invoices');
  revalidatePath('/dashboard');
}

export async function createInvoice(
  _previousState: State,
  formData: FormData,
): Promise<State> {
  const parsedData = InvoiceSchema.safeParse({
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });

  if (!parsedData.success) {
    return {
      errors: parsedData.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Create Invoice.',
    };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  const { customerId, amount, status } = parsedData.data;
  try {
    const customers = await sql`
      SELECT id FROM customers WHERE id = ${customerId} LIMIT 1
    `;

    if (customers.length === 0) {
      return { message: 'The selected customer could not be found.' };
    }

    const amountInCents = Math.round(amount * 100);
    const date = new Date().toISOString().split('T')[0];
    const createdInvoices = await sql`
      INSERT INTO invoices (customer_id, amount, status, date)
      VALUES (${customerId}, ${amountInCents}, ${status}, ${date})
      RETURNING id
    `;

    if (createdInvoices.length === 0) {
      return { message: 'The invoice could not be created.' };
    }
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to create invoice.' };
  }

  revalidateInvoicePages();
  redirect('/dashboard/invoices');
}

export async function updateInvoice(
  id: string,
  _previousState: State,
  formData: FormData,
): Promise<State> {
  const parsedData = InvoiceSchema.safeParse({
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });

  if (!parsedData.success) {
    return {
      errors: parsedData.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Update Invoice.',
    };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  const parsedId = InvoiceIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: 'Invalid invoice.' };
  }

  const { customerId, amount, status } = parsedData.data;
  try {
    const customers = await sql`
      SELECT id FROM customers WHERE id = ${customerId} LIMIT 1
    `;

    if (customers.length === 0) {
      return { message: 'The selected customer could not be found.' };
    }

    const amountInCents = Math.round(amount * 100);
    const updatedInvoices = await sql`
      UPDATE invoices
      SET customer_id = ${customerId}, amount = ${amountInCents}, status = ${status}
      WHERE id = ${parsedId.data}
      RETURNING id
    `;

    if (updatedInvoices.length === 0) {
      return { message: 'Invoice not found.' };
    }
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to update invoice.' };
  }

  revalidateInvoicePages();
  redirect('/dashboard/invoices');
}

export async function deleteInvoice(
  id: string,
  _previousState: State,
): Promise<State> {
  const parsedId = InvoiceIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: 'Invalid invoice.' };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  try {
    const deletedInvoices = await sql`
      DELETE FROM invoices WHERE id = ${parsedId.data} RETURNING id
    `;

    if (deletedInvoices.length === 0) {
      return { message: 'Invoice not found.' };
    }
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to delete invoice.' };
  }

  revalidateInvoicePages();
  return { message: '' };
}
