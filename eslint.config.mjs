import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      /*
        timestamp จาก server (ISO/UTC) ต้องแสดงด้วย formatErpDateTime / formatErpTime
        (@/lib/datetime/erp-timezone) — dayjs(value).format("...HH...") ใช้โซนเวลาของเบราว์เซอร์
        เบราว์เซอร์ตั้ง UTC แล้วเวลาคลาด 7 ชม. · dayjs() ไม่มี argument (เวลาเครื่องทำหัวรายงาน/ชื่อไฟล์) ไม่โดนกฎนี้
      */
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='format'][callee.object.type='CallExpression'][callee.object.callee.name='dayjs'][callee.object.arguments.length>0][arguments.0.value=/H{1,2}:/]",
          message:
            "ห้าม dayjs(value).format('...HH:mm') กับ timestamp จาก server — ใช้ formatErpDateTime/formatErpTime จาก @/lib/datetime/erp-timezone (เวลาไทย Asia/Bangkok)",
        },
      ],
    },
  },
]);

export default eslintConfig;
