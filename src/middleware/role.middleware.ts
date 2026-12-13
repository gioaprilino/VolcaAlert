
import type { Request, Response, NextFunction } from "express";

import type { UserRole } from "@prisma/client";

export function authorize(...allowedRoles: UserRole[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Autentikasi diperlukan.",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "Anda tidak memiliki izin untuk mengakses resource ini.",
      });
      return;
    }

    next();
  };
}
