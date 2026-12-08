import type { Metadata } from 'next';
import { fetchFilteredCustomers } from '@/app/lib/data';
import type { FormattedCustomersTable } from '@/app/lib/definitions';
import CustomersTable from '@/app/ui/customers/table';

export const metadata: Metadata = {
  title: 'Customers',
};

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ query?: string }>;
}) {
  const params = await searchParams;
  const query = params?.query ?? '';
  const customers: FormattedCustomersTable[] = await fetchFilteredCustomers(
    query,
  );

  return <CustomersTable customers={customers} />;
}