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
    name?: string[];
    email?: string[];
    image_url?: string[];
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

const CustomerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter a customer name.')
    .max(255, 'Name must be 255 characters or less.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(255, 'Email must be 255 characters or less.'),
  image_url: z
    .string()
    .trim()
    .min(1, 'Please enter an image URL.')
    .max(255, 'Image URL must be 255 characters or less.'),
});

const CustomerIdSchema = z.string().uuid();

function revalidateCustomerPages() {
  revalidatePath('/dashboard/customers');
  revalidatePath('/dashboard/invoices');
  revalidatePath('/dashboard');
}

export async function createCustomer(
  _previousState: State,
  formData: FormData,
): Promise<State> {
  const parsedData = CustomerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    image_url: formData.get('image_url'),
  });

  if (!parsedData.success) {
    return {
      errors: parsedData.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Create Customer.',
    };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  const { name, email, image_url } = parsedData.data;
  try {
    const existing = await sql`
      SELECT id FROM customers WHERE email = ${email} LIMIT 1
    `;
    if (existing.length > 0) {
      return { message: 'A customer with this email already exists.' };
    }

    const created = await sql`
      INSERT INTO customers (name, email, image_url)
      VALUES (${name}, ${email}, ${image_url})
      RETURNING id
    `;
    if (created.length === 0) {
      return { message: 'The customer could not be created.' };
    }
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to create customer.' };
  }

  revalidateCustomerPages();
  redirect('/dashboard/customers');
}

export async function updateCustomer(
  id: string,
  _previousState: State,
  formData: FormData,
): Promise<State> {
  const parsedData = CustomerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    image_url: formData.get('image_url'),
  });

  if (!parsedData.success) {
    return {
      errors: parsedData.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Update Customer.',
    };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  const parsedId = CustomerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: 'Invalid customer.' };
  }

  const { name, email, image_url } = parsedData.data;
  try {
    const existing = await sql`
      SELECT id FROM customers
      WHERE email = ${email} AND id <> ${parsedId.data}
      LIMIT 1
    `;
    if (existing.length > 0) {
      return { message: 'A customer with this email already exists.' };
    }

    const updated = await sql`
      UPDATE customers
      SET name = ${name}, email = ${email}, image_url = ${image_url}
      WHERE id = ${parsedId.data}
      RETURNING id
    `;
    if (updated.length === 0) {
      return { message: 'Customer not found.' };
    }
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to update customer.' };
  }

  revalidateCustomerPages();
  redirect('/dashboard/customers');
}

export async function deleteCustomer(
  id: string,
  _previousState: State,
): Promise<State> {
  const parsedId = CustomerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return { message: 'Invalid customer.' };
  }

  if (!sql) {
    return { message: 'PostgreSQL is not configured.' };
  }

  try {
    await sql.begin(async (transaction) => {
      await transaction`DELETE FROM invoices WHERE customer_id = ${parsedId.data}`;
      await transaction`DELETE FROM customers WHERE id = ${parsedId.data}`;
    });
  } catch (error) {
    console.error('Database Error:', error);
    return { message: 'Database Error: Failed to delete customer.' };
  }

  revalidateCustomerPages();
  return { message: '' };
}
