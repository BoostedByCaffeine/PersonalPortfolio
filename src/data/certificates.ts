export interface CertificateItem {
  id: string;
  index: string;
  title: string;
  shortTitle: string;
  certificateType: string;
  issuer: string;
  issuerUnit: string;
  program: string;
  dateIssued: string;
  isoDate: string;
  durationHours: number;
  durationLabel: string;
  platform: string;
  recipient: string;
  signatory: string;
  signatoryRole: string;
  courseCode?: string;
  certificateNo?: string;
  previewSrc: string;
  previewWidth: number;
  previewHeight: number;
  pdfSrc: string;
  downloadFilename: string;
  alt: string;
}

export const CERTIFICATES: readonly CertificateItem[] = [
  {
    id: 'dict-upskilling-data-privacy-2025',
    index: '01',
    title:
      'Upskilling in the 21st Century for Global Competitiveness with Secure Data Privacy',
    shortTitle: '21st Century Upskilling & Secure Data Privacy',
    certificateType: 'Certificate of Participation',
    issuer: 'DICT Region 2',
    issuerUnit:
      'Department of Information and Communications Technology · Region 2',
    program: '4-Hour Webinar Series',
    dateIssued: 'February 8, 2025',
    isoDate: '2025-02-08',
    durationHours: 4,
    durationLabel: '4 Hours',
    platform: 'Zoom Meeting Platform',
    recipient: 'Dominique Anton E. Valois',
    signatory: 'Engr. Pinky T. Jimenez, PECE, Ph.D.',
    signatoryRole: 'Regional Director, DICT Region 2',
    previewSrc: '/assets/aistudio/cert_upskilling_data_privacy_2025.webp',
    previewWidth: 1600,
    previewHeight: 1236,
    pdfSrc:
      '/assets/aistudio/Upskilling_in_21st_Century_and_Data_Privacy_Valois__8bc2ee0c.pdf',
    downloadFilename:
      'DICT-Region2-Upskilling-21st-Century-Data-Privacy-Valois.pdf',
    alt: 'DICT Region 2 Certificate of Participation awarded to Dominique Anton E. Valois for Upskilling in the 21st Century for Global Competitiveness with Secure Data Privacy on February 8, 2025',
  },
  {
    id: 'dict-figma-101-part-2-2024',
    index: '02',
    title: 'Figma 101: An Introductory Workshop on UX Design for Students Part 2',
    shortTitle: 'Figma 101: UX Design Workshop (Part 2)',
    certificateType: 'Certificate of Participation',
    issuer: 'DICT Region V – Camarines Sur',
    issuerUnit: 'ILCDB · Tech4ED DTC Initiative — TechTalks Thursday 2024',
    program: 'TechTalks Thursday 2024',
    dateIssued: 'March 21, 2024',
    isoDate: '2024-03-21',
    durationHours: 2,
    durationLabel: '2 Hours',
    platform: 'Zoom.US & Facebook Live',
    recipient: 'Dominique Anton E. Valois',
    signatory: 'Maria Peñafrancia L. Nepomuceno',
    signatoryRole: 'Provincial Officer, DICT Camarines Sur',
    courseCode: 'DICTR5:2024-W-FUXD-1',
    certificateNo: '2024-TPWEB2223',
    previewSrc: '/assets/aistudio/cert_figma_101_part2_2024.webp',
    previewWidth: 1600,
    previewHeight: 1132,
    pdfSrc: '/assets/aistudio/FigmaPart2Cert_Valois_a29f3f57.pdf',
    downloadFilename: 'DICT-RegionV-Figma-101-UX-Design-Part2-Valois.pdf',
    alt: 'DICT Region V Camarines Sur Certificate of Participation awarded to Dominique Anton E. Valois for Figma 101 UX Design Workshop Part 2 on March 21, 2024, Certificate No. 2024-TPWEB2223',
  },
  {
    id: 'dict-figma-101-part-1-2024',
    index: '03',
    title: 'Figma 101: An Introductory Workshop on UX Design for Students Part 1',
    shortTitle: 'Figma 101: UX Design Workshop (Part 1)',
    certificateType: 'Certificate of Participation',
    issuer: 'DICT Region V – Camarines Sur',
    issuerUnit: 'ILCDB · Tech4ED DTC Initiative — TechTalks Thursday 2024',
    program: 'TechTalks Thursday 2024',
    dateIssued: 'March 14, 2024',
    isoDate: '2024-03-14',
    durationHours: 2,
    durationLabel: '2 Hours',
    platform: 'Zoom.US & Facebook Live',
    recipient: 'Dominique Anton E. Valois',
    signatory: 'Maria Peñafrancia L. Nepomuceno',
    signatoryRole: 'Provincial Officer, DICT Camarines Sur',
    courseCode: 'DICTR5:2024-W-FUXD-1',
    certificateNo: '2024-TPWEB1186',
    previewSrc: '/assets/aistudio/cert_figma_101_part1_2024.webp',
    previewWidth: 1600,
    previewHeight: 1132,
    pdfSrc: '/assets/aistudio/FigmaPart1Cert_Valois_6c369ebb.pdf',
    downloadFilename: 'DICT-RegionV-Figma-101-UX-Design-Part1-Valois.pdf',
    alt: 'DICT Region V Camarines Sur Certificate of Participation awarded to Dominique Anton E. Valois for Figma 101 UX Design Workshop Part 1 on March 14, 2024, Certificate No. 2024-TPWEB1186',
  },
] as const;
