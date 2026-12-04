"use server";

import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { UpdateUserNameService } from "src/server/application/user/update-user-name.service";
import { auth } from "src/server/auth/auth";
import { authMiddleware } from "src/server/auth/middleware";
import { db } from "src/server/infrastructure/db/client";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { DrizzleUserRepository } from "src/server/infrastructure/user/drizzle-user.repository";
import { z } from "zod";

export const updateUserNameFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ name: z.string().trim().min(1) }))
  .handler(async ({ data, context }) => {
    const uow = new DrizzleUnitOfWork(db);
    await new UpdateUserNameService({
      userRepo: new DrizzleUserRepository(uow),
      uow,
    }).execute({ userId: context.session.user.id, name: data.name });
    await auth.api.getSession({
      headers: getRequestHeaders(),
      query: { disableCookieCache: true },
    });
  });
