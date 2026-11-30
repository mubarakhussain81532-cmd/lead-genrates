export type ApiError = {
  error: string;
  issues?: Array<{ path: string; message: string }>;
};

export type PublicProductFile = {
  id: string;
  name: string;
  format: string;
  contentType?: string;
  size?: number;
  uploadedAt?: string;
  approvedSample: boolean;
};

export type AdminProductFile = PublicProductFile & {
  url: string;
  downloadUrl: string;
};

export type PublicProduct = {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
  files: PublicProductFile[];
  sampleFiles: PublicProductFile[];
  overview: string;
  totalRecords: number | null;
  dataCoverage: string;
  availableFields: string[];
  benefits: string[];
  useCases: string[];
  pricePaise: number | null;
  originalPricePaise: number | null;
  discountPercent: number | null;
  sampleAvailable: boolean;
  downloadAvailable: boolean;
  isActive: boolean;
  createdAt: string;
};

export type AdminProduct = PublicProduct & {
  files: AdminProductFile[];
  sampleFiles: AdminProductFile[];
};
