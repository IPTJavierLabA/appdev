'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  EnvelopeIcon,
  PhotoIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { Button } from '@/app/ui/button';
import { createCustomer, type State } from '@/app/lib/actions';

export default function CreateCustomerForm() {
  const initialState: State = { message: null, errors: {} };
  const [state, formAction, isPending] = useActionState(
    createCustomer,
    initialState,
  );

  return (
    <form action={formAction}>
      <div className="rounded-md bg-gray-50 p-4 md:p-6">
        <Field
          id="name"
          label="Customer name"
          name="name"
          placeholder="Enter customer name"
          icon={<UserCircleIcon className="h-[18px] w-[18px]" />}
          errors={state.errors?.name}
        />
        <Field
          id="email"
          label="Email"
          name="email"
          type="email"
          placeholder="Enter email address"
          icon={<EnvelopeIcon className="h-[18px] w-[18px]" />}
          errors={state.errors?.email}
        />
        <Field
          id="image_url"
          label="Profile image URL"
          name="image_url"
          placeholder="/customers/example.png"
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
          Create Customer
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  name,
  type = 'text',
  placeholder,
  icon,
  errors,
}: {
  id: string;
  label: string;
  name: string;
  type?: string;
  placeholder: string;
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
          placeholder={placeholder}
          className="peer block w-full rounded-md border border-gray-200 py-2 pl-10 text-sm outline-2 placeholder:text-gray-500"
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
