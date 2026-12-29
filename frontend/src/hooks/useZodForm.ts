import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { type DefaultValues, type FieldValues, type Path, useForm } from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from '@/services/api';

/**
 * A form validated by a shared schema. If the server still rejects a field, its
 * message appears next to that field, exactly like a client-side one.
 */
export function useZodForm<Input extends FieldValues, Output>(
  schema: z.ZodType<Output, Input>,
  defaultValues?: DefaultValues<Input>,
) {
  const form = useForm<Input, unknown, Output>({ resolver: zodResolver(schema), defaultValues });
  const [submitError, setSubmitError] = useState<unknown>(null);

  const submit = (action: (values: Output) => Promise<void>) =>
    form.handleSubmit(async (values) => {
      setSubmitError(null);
      try {
        await action(values);
      } catch (error) {
        setSubmitError(error);
        if (error instanceof ApiError) {
          for (const detail of error.details) form.setError(detail.path as Path<Input>, { message: detail.message });
        }
      }
    });

  return { ...form, submit, submitError };
}
