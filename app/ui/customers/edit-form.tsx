'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  EnvelopeIcon,
  PhotoIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { Button } from '@/app/ui/button';
import { updateCustomer, type State } from '@/app/lib/actions';
import type { CustomerForm } from '@/app/lib/definitions';

export default function EditCustomerForm({
  customer,
}: {
  customer: CustomerForm;
}) {
  const updateCustomerWithId = updateCustomer.bind(null, customer.id);
  const initialState: State = { message: null, errors: {} };
  const [state, formAction, isPending] = useActionState(
    updateCustomerWithId,
    initialState,
  );

  return (
    <form action={formAction}>
      <div className="rounded-md bg-gray-50 p-4 md:p-6">
        <CustomerField
          id="name"
          label="Customer name"
          name="name"
          defaultValue={customer.name}
          icon={<UserCircleIcon className="h-[18px] w-[18px]" />}
          errors={state.errors?.name}
        />
        <CustomerField
          id="email"
          label="Email"
          name="email"
          type="email"
          defaultValue={customer.email}
          icon={<EnvelopeIcon className="h-[18px] w-[18px]" />}
          errors={state.errors?.email}
        />
        <CustomerField
          id="image_url"
          label="Profile image URL"
          name="image_url"
          defaultValue={customer.image_url}
          icon={<PhotoIcon className="h-[18px] w-[18px]" />}
          errors={state.errors?.image_url}
        />
      </div>
      <div className="mt-6 flex justify-end gap-4">
        {state.message ? (
          <p role="alert" className="self-center text-sm text-red-600">
            {state.message}
          </p>
        ) : null}
        <Link
          href="/dashboard/customers"
          className="flex h-10 items-center rounded-lg bg-gray-100 px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"
        >
          Cancel
        </Link>
        <Button type="submit" disabled={isPending}>
          Edit Customer
        </Button>
      </div>
    </form>
  );
}

function CustomerField({
  id,
  label,
  name,
  type = 'text',
  defaultValue,
  icon,
  errors,
}: {
  id: string;
  label: string;
  name: string;
  type?: string;
  defaultValue: string;
  icon: React.ReactNode;
  errors?: string[];
}) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          defaultValue={defaultValue}
          className="block w-full rounded-md border border-gray-200 py-2 pl-10 text-sm"
          aria-describedby={`${id}-error`}
          aria-invalid={Boolean(errors)}
        />
        <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
          {icon}
        </div>
      </div>
      <div id={`${id}-error`} aria-live="polite" aria-atomic="true">
        {errors?.map((error) => (
          <p className="mt-2 text-sm text-red-500" key={error}>
            {error}
          </p>
        ))}
      </div>
    </div>
  );
}
