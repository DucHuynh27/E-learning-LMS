"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";

export function PaymentDialog({
  courseTitle,
  priceLabel,
  payerName,
  onSuccess,
  onClose,
}: {
  courseTitle: string;
  priceLabel: string;
  payerName: string;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const transferContent = `${payerName} - ${courseTitle}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thanh toán học phí"
      onClick={onClose}
    >
      <div
        className="site-panel w-full max-w-sm p-6 text-center"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">Thanh toán học phí</h2>
        <p className="mt-1 text-sm text-muted-foreground">{courseTitle}</p>

        <div className="mt-4 rounded-xl bg-muted/40 p-3">
          <p className="text-sm text-muted-foreground">Số tiền cần thanh toán</p>
          <p className="mt-1 text-2xl font-bold text-primary">{priceLabel}</p>
        </div>

        <Image
          src="/payment-qr.jpg"
          alt="Mã QR thanh toán qua Techcombank / VietQR"
          width={712}
          height={822}
          className="mx-auto mt-4 h-60 w-auto rounded-xl border"
        />

        <div className="mt-4 rounded-xl bg-muted/40 p-3 text-left">
          <p className="text-sm text-muted-foreground">Nội dung chuyển khoản</p>
          <p className="mt-1 break-words font-medium">{transferContent}</p>
        </div>

        <p className="mt-3 text-sm text-muted-foreground">
          Mở ứng dụng ngân hàng, quét mã QR và nhập đúng nội dung chuyển khoản.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={onSuccess}>Thanh toán thành công</Button>
          <Button variant="ghost" onClick={onClose}>
            Để sau
          </Button>
        </div>
      </div>
    </div>
  );
}
