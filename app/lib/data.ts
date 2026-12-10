import postgres from 'postgres';
import {
  CustomerForm,
  CustomerField,
  CustomersTableType,
  InvoiceForm,
  InvoicesTable,
  LatestInvoiceRaw,
  Revenue,
} from './definitions';
import { formatCurrency } from './utils';
import { customers, invoices, revenue } from './placeholder-data';

const connectionString = process.env.POSTGRES_URL;
const sql = connectionString
  ? postgres(connectionString, {
      ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : 'require',
    })
  : null;

export async function fetchRevenue() {
  if (!sql) {
    return revenue;
  }

  try {
    // Artificially delay a response for demo purposes.
    // Don't do this in production :)

    // console.log('Fetching revenue data...');
    // await new Promise((resolve) => setTimeout(resolve, 3000));

    const data = await sql<Revenue[]>`SELECT * FROM revenue`;

    // console.log('Data fetch completed after 3 seconds.');

    return data;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch revenue data.');
  }
}

export async function fetchLatestInvoices() {
  if (!sql) {
    return [...invoices]
      .sort((first, second) => second.date.localeCompare(first.date))
      .slice(0, 5)
      .map((invoice) => {
        const customer = customers.find(
          (item) => item.id === invoice.customer_id,
        );

        return {
          id: `${invoice.customer_id}-${invoice.date}`,
          name: customer?.name ?? 'Customer',
          email: customer?.email ?? '',
          image_url: customer?.image_url ?? '/customers/evil-rabbit.png',
          amount: formatCurrency(invoice.amount),
        };
      });
  }

  try {
    const data = await sql<LatestInvoiceRaw[]>`
      SELECT invoices.amount, customers.name, customers.image_url, customers.email, invoices.id
      FROM invoices
      JOIN customers ON invoices.customer_id = customers.id
      ORDER BY invoices.date DESC
      LIMIT 5`;

    const latestInvoices = data.map((invoice) => ({
      ...invoice,
      amount: formatCurrency(invoice.amount),
    }));
    return latestInvoices;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch the latest invoices.');
  }
}

export async function fetchCardData() {
  if (!sql) {
    const totalPaidInvoices = invoices
      .filter((invoice) => invoice.status === 'paid')
      .reduce((total, invoice) => total + invoice.amount, 0);
    const totalPendingInvoices = invoices
      .filter((invoice) => invoice.status === 'pending')
      .reduce((total, invoice) => total + invoice.amount, 0);

    return {
      numberOfCustomers: customers.length,
      numberOfInvoices: invoices.length,
      totalPaidInvoices: formatCurrency(totalPaidInvoices),
      totalPendingInvoices: formatCurrency(totalPendingInvoices),
    };
  }

  try {
    // You can probably combine these into a single SQL query
    // However, we are intentionally splitting them to demonstrate
    // how to initialize multiple queries in parallel with JS.
    const invoiceCountPromise = sql`SELECT COUNT(*) FROM invoices`;
    const customerCountPromise = sql`SELECT COUNT(*) FROM customers`;
    const invoiceStatusPromise = sql`SELECT
         SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) AS "paid",
         SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) AS "pending"
         FROM invoices`;

    const data = await Promise.all([
      invoiceCountPromise,
      customerCountPromise,
      invoiceStatusPromise,
    ]);

    const numberOfInvoices = Number(data[0][0].count ?? '0');
    const numberOfCustomers = Number(data[1][0].count ?? '0');
    const totalPaidInvoices = formatCurrency(data[2][0].paid ?? '0');
    const totalPendingInvoices = formatCurrency(data[2][0].pending ?? '0');

    return {
      numberOfCustomers,
      numberOfInvoices,
      totalPaidInvoices,
      totalPendingInvoices,
    };
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch card data.');
  }
}

const ITEMS_PER_PAGE = 6;

function getPlaceholderFilteredInvoices(query: string): InvoicesTable[] {
  const normalizedQuery = query.toLocaleLowerCase();
  const filteredInvoices: InvoicesTable[] = [];

  for (const invoice of invoices) {
    const customer = customers.find((item) => item.id === invoice.customer_id);

    if (
      !customer ||
      (invoice.status !== 'pending' && invoice.status !== 'paid')
    ) {
      continue;
    }

    filteredInvoices.push({
      id: `${invoice.customer_id}-${invoice.date}`,
      customer_id: invoice.customer_id,
      name: customer.name,
      email: customer.email,
      image_url: customer.image_url,
      date: invoice.date,
      amount: invoice.amount,
      status: invoice.status,
    });
  }

  return filteredInvoices
    .filter((invoice) =>
      [
        invoice.name,
        invoice.email,
        invoice.amount,
        invoice.date,
        invoice.status,
      ].some((value) =>
        value.toString().toLocaleLowerCase().includes(normalizedQuery),
      ),
    )
    .sort((first, second) => second.date.localeCompare(first.date));
}

export async function fetchFilteredInvoices(
  query: string,
  currentPage: number,
) {
  if (!sql) {
    const offset = (currentPage - 1) * ITEMS_PER_PAGE;
    return getPlaceholderFilteredInvoices(query).slice(
      offset,
      offset + ITEMS_PER_PAGE,
    );
  }

  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  try {
    const invoices = await sql<InvoicesTable[]>`
      SELECT
        invoices.id,
        invoices.customer_id,
        invoices.amount,
        invoices.date,
        invoices.status,
        customers.name,
        customers.email,
        customers.image_url
      FROM invoices
      JOIN customers ON invoices.customer_id = customers.id
      WHERE
        customers.name ILIKE ${`%${query}%`} OR
        customers.email ILIKE ${`%${query}%`} OR
        invoices.amount::text ILIKE ${`%${query}%`} OR
        invoices.date::text ILIKE ${`%${query}%`} OR
        invoices.status ILIKE ${`%${query}%`}
      ORDER BY invoices.date DESC
      LIMIT ${ITEMS_PER_PAGE} OFFSET ${offset}
    `;

    return invoices;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoices.');
  }
}

export async function fetchInvoicesPages(query: string) {
  if (!sql) {
    return Math.ceil(
      getPlaceholderFilteredInvoices(query).length / ITEMS_PER_PAGE,
    );
  }

  try {
    const data = await sql`SELECT COUNT(*)
    FROM invoices
    JOIN customers ON invoices.customer_id = customers.id
    WHERE
      customers.name ILIKE ${`%${query}%`} OR
      customers.email ILIKE ${`%${query}%`} OR
      invoices.amount::text ILIKE ${`%${query}%`} OR
      invoices.date::text ILIKE ${`%${query}%`} OR
      invoices.status ILIKE ${`%${query}%`}
  `;

    const totalPages = Math.ceil(Number(data[0].count) / ITEMS_PER_PAGE);
    return totalPages;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch total number of invoices.');
  }
}

export async function fetchInvoiceById(
  id: string,
): Promise<InvoiceForm | undefined> {
  if (!sql) {
    const invoice = invoices.find(
      (item) => `${item.customer_id}-${item.date}` === id,
    );
    const customer = invoice
      ? customers.find((item) => item.id === invoice.customer_id)
      : undefined;

    if (!invoice || !customer) {
      return undefined;
    }

    if (invoice.status !== 'pending' && invoice.status !== 'paid') {
      return undefined;
    }

    const status: InvoiceForm['status'] = invoice.status;

    return {
      id,
      customer_id: invoice.customer_id,
      amount: invoice.amount / 100,
      status,
    };
  }

  try {
    const data = await sql<InvoiceForm[]>`
      SELECT
        invoices.id,
        invoices.customer_id,
        invoices.amount,
        invoices.status
      FROM invoices
      WHERE invoices.id = ${id};
    `;

    const invoice = data.map((invoice) => ({
      ...invoice,
      // Convert amount from cents to dollars
      amount: invoice.amount / 100,
    }));

    return invoice[0];
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch invoice.');
  }
}

export async function fetchCustomers() {
  if (!sql) {
    return customers
      .map(({ id, name }) => ({ id, name }))
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  try {
    const customers = await sql<CustomerField[]>`
      SELECT
        id,
        name
      FROM customers
      ORDER BY name ASC
    `;

    return customers;
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch all customers.');
  }
}

export async function fetchFilteredCustomers(query: string) {
  if (!sql) {
    const normalizedQuery = query.toLocaleLowerCase();

    return customers
      .filter(
        (customer) =>
          customer.name.toLocaleLowerCase().includes(normalizedQuery) ||
          customer.email.toLocaleLowerCase().includes(normalizedQuery),
      )
      .map((customer) => {
        const customerInvoices = invoices.filter(
          (invoice) => invoice.customer_id === customer.id,
        );
        const totalPending = customerInvoices
          .filter((invoice) => invoice.status === 'pending')
          .reduce((total, invoice) => total + invoice.amount, 0);
        const totalPaid = customerInvoices
          .filter((invoice) => invoice.status === 'paid')
          .reduce((total, invoice) => total + invoice.amount, 0);

        return {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          image_url: customer.image_url,
          total_invoices: customerInvoices.length,
          total_pending: formatCurrency(totalPending),
          total_paid: formatCurrency(totalPaid),
        };
      })
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  try {
    const data = await sql<CustomersTableType[]>`
		SELECT
		  customers.id,
		  customers.name,
		  customers.email,
		  customers.image_url,
		  COUNT(invoices.id) AS total_invoices,
		  SUM(CASE WHEN invoices.status = 'pending' THEN invoices.amount ELSE 0 END) AS total_pending,
		  SUM(CASE WHEN invoices.status = 'paid' THEN invoices.amount ELSE 0 END) AS total_paid
		FROM customers
		LEFT JOIN invoices ON customers.id = invoices.customer_id
		WHERE
		  customers.name ILIKE ${`%${query}%`} OR
        customers.email ILIKE ${`%${query}%`}
		GROUP BY customers.id, customers.name, customers.email, customers.image_url
		ORDER BY customers.name ASC
	  `;

    const customers = data.map((customer) => ({
      ...customer,
      total_pending: formatCurrency(customer.total_pending),
      total_paid: formatCurrency(customer.total_paid),
    }));

    return customers;
  } catch (err) {
    console.error('Database Error:', err);
    throw new Error('Failed to fetch customer table.');
  }
}

export async function fetchCustomerById(
  id: string,
): Promise<CustomerForm | undefined> {
  if (!sql) {
    return customers.find((customer) => customer.id === id);
  }

  try {
    const data = await sql<CustomerForm[]>`
      SELECT id, name, email, image_url
      FROM customers
      WHERE id = ${id}
    `;

    return data[0];
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch customer.');
  }
}
