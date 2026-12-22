'use client';

import { CheckOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  Avatar,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Pagination,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import {
  useAdminVerificationsQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
} from '@/api/verifications';
import { reasonRules } from '@/components/moderation/reasonRules';
import {
  approveInputFor,
  decidedByLabel,
  decisionAvailability,
  isFiledByProducer,
  referenceNumberUse,
  verificationDecisionErrorMessage,
} from '@/components/verifications/decisions';
import { DocumentViewer } from '@/components/verifications/DocumentViewer';
import { evidenceLabel } from '@/components/verifications/evidence';
import { groupByApplicant, groupRowSpans } from '@/components/verifications/grouping';
import { ProducerCaseSummary, ProducerCaseTags } from '@/components/verifications/ProducerCase';
import { formatTaxIdNumber } from '@/components/verifications/producerCaseFormat';
import { formatCalendarDate, formatDateTime } from '@/lib/dates';
import { errorText, isConflict } from '@/lib/errors';
import { enumLabel, enumOptions } from '@/lib/labels';
import { ALL_FILTER, readEnumParam, withParams } from '@/lib/urlFilters';
import {
  isVerificationLinkKind,
  VERIFICATION_REFERENCE_MAX_LENGTH,
  VerificationStatusValues,
  type AdminVerificationView,
  type ApproveVerificationInput,
  type RejectVerificationInput,
  type VerificationStatus,
} from '@/shared';

const DEFAULT_STATUS: VerificationStatus = 'PENDING';
const PATH = '/verifications';
/** Pages hold whole applicants, so a producer's documents never split across pages. */
const GROUPS_PER_PAGE = 20;
const DATE_FMT = 'd MMM yyyy HH:mm';
const STATUS_COLORS: Record<VerificationStatus, string> = {
  PENDING: 'processing',
  APPROVED: 'success',
  REJECTED: 'error',
  EXPIRED: 'default',
};

function applicantLabel(v: AdminVerificationView): string {
  return v.profile?.displayName ?? v.applicant.fullName ?? v.applicant.phone ?? v.applicant.userId;
}

const REFERENCE_HELP = {
  public: "Licence / registry number as it should appear on the producer's public trust card.",
  private: 'Kept on the record only — just licence kinds show it publicly.',
} as const;

function VerificationsQueue() {
  const params = useSearchParams();
  const router = useRouter();
  const status =
    params.get('status') === ALL_FILTER
      ? undefined
      : (readEnumParam(params, 'status', VerificationStatusValues) ?? DEFAULT_STATUS);
  const setStatus = (v: string) =>
    router.replace(withParams(PATH, params, { status: v === DEFAULT_STATUS ? undefined : v }));
  // The page belongs to the status it was chosen under, so any status change
  // (the Select, or back/forward through the URL) starts again at page 1.
  const statusKey = status ?? ALL_FILTER;
  const [paging, setPaging] = useState({ statusKey, page: 1 });
  const page = paging.statusKey === statusKey ? paging.page : 1;
  const setPage = (next: number) => setPaging({ statusKey, page: next });
  // The drawer shows the row as the queue holds it NOW (a Didit result or
  // another reviewer's decision may land after it opened), falling back to
  // the row as it was clicked once the queue no longer holds it.
  const [picked, setPicked] = useState<AdminVerificationView | null>(null);
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null);
  const [approveForm] = Form.useForm<ApproveVerificationInput>();
  const [rejectForm] = Form.useForm<RejectVerificationInput>();
  const list = useAdminVerificationsQuery(status);
  const selected = picked ? (list.data?.find((v) => v.id === picked.id) ?? picked) : null;
  const openRow = (v: AdminVerificationView) => {
    setPicked(v);
    // Reopening a row must show its current state (e.g. a Didit pass).
    void list.refetch();
  };
  // Round 4 set 2: one applicant's documents together (a producer's case is
  // several documents judged as one), applicants oldest first.
  const groups = useMemo(() => groupByApplicant(list.data ?? []), [list.data]);
  const pageCount = Math.max(1, Math.ceil(groups.length / GROUPS_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const pageGroups = groups.slice(
    (currentPage - 1) * GROUPS_PER_PAGE,
    currentPage * GROUPS_PER_PAGE,
  );
  const rowSpans = groupRowSpans(pageGroups);
  // Personal-ID kinds take no reference number (the API refuses one).
  const referenceUse = selected ? referenceNumberUse(selected.kind) : 'none';
  const approve = useApproveVerificationMutation();
  const reject = useRejectVerificationMutation();
  const submittingRef = useRef(false);

  // antd's Modal does not catch a rejected onOk, and validateFields() rejects
  // on an invalid form — so validate inside a guard that also closes the
  // double-click window before the mutation's isPending flips.
  const runDecision = async <T,>(
    validate: () => Promise<T>,
    run: (input: T) => Promise<unknown>,
  ): Promise<void> => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      let input: T;
      try {
        input = await validate();
      } catch {
        return;
      }
      await run(input);
    } finally {
      submittingRef.current = false;
    }
  };

  const columns: ColumnsType<AdminVerificationView> = [
    {
      title: 'Applicant',
      key: 'applicant',
      // One merged cell per applicant: the group's first row spans the rest.
      onCell: (v) => ({ rowSpan: rowSpans.get(v.id) ?? 1 }),
      render: (_, v) => {
        const documents = rowSpans.get(v.id) ?? 1;
        return (
          <Space orientation="vertical" size={2}>
            <Typography.Text>{applicantLabel(v)}</Typography.Text>
            <Typography.Text type="secondary" className="text-xs">
              {enumLabel(v.applicant.role)} · {v.applicant.phone ?? 'no phone'}
              {documents > 1 && ` · ${documents} documents`}
            </Typography.Text>
            {v.profile?.kind === 'PRODUCER' && (
              <ProducerCaseTags
                entityType={v.profile.entityType}
                summary={v.profile.verificationSummary}
              />
            )}
            {v.profile?.guardianManaged && (
              <Tag color="purple" className="!me-0 self-start" data-testid="guardian-managed-tag">
                Guardian-managed
              </Tag>
            )}
          </Space>
        );
      },
    },
    { title: 'Kind', dataIndex: 'kind', key: 'kind', width: 190, render: enumLabel },
    {
      title: 'Evidence',
      key: 'doc',
      width: 120,
      responsive: ['md'],
      render: (_, v) => {
        const evidence = evidenceLabel(v);
        return <Tag color={evidence.present ? 'blue' : 'default'}>{evidence.text}</Tag>;
      },
    },
    {
      title: 'Submitted',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 170,
      responsive: ['lg'],
      render: (d: string) => format(new Date(d), DATE_FMT),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s: VerificationStatus) => <Tag color={STATUS_COLORS[s]}>{enumLabel(s)}</Tag>,
    },
  ];

  const closeAll = () => {
    setDecision(null);
    setPicked(null);
  };

  // QA 2026-11-02: a 409 means the row moved on (another reviewer decided
  // first, or Didit's result changed). Close the dialog and drawer and
  // refetch, instead of leaving the modal stuck on a stale row.
  const onDecisionError = (e: unknown) => {
    if (!isConflict(e)) return;
    closeAll();
    void list.refetch();
  };

  const onApprove = () => {
    if (!selected) return;
    const { id, kind } = selected;
    return runDecision(
      () => approveForm.validateFields(),
      (values) =>
        toast
          .promise(approve.mutateAsync({ id, input: approveInputFor(kind, values) }), {
            loading: 'Approving…',
            success: 'Verification approved',
            error: verificationDecisionErrorMessage,
          })
          .then(closeAll)
          .catch(onDecisionError),
    );
  };

  const onReject = () => {
    if (!selected) return;
    const id = selected.id;
    return runDecision(
      () => rejectForm.validateFields(),
      (input) =>
        toast
          .promise(reject.mutateAsync({ id, input: { reason: input.reason.trim() } }), {
            loading: 'Rejecting…',
            success: 'Verification rejected — the applicant sees the reason',
            error: verificationDecisionErrorMessage,
          })
          .then(closeAll)
          .catch(onDecisionError),
    );
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <div className="flex items-center justify-between">
        <Typography.Title level={3} className="!mb-0">
          Verifications
        </Typography.Title>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            loading={list.isFetching}
            onClick={() => void list.refetch()}
          >
            Refresh
          </Button>
          <Select<string>
            aria-label="Status"
            value={status ?? ALL_FILTER}
            onChange={setStatus}
            style={{ width: 180 }}
            options={[
              { value: ALL_FILTER, label: 'All statuses' },
              ...enumOptions(VerificationStatusValues),
            ]}
          />
        </Space>
      </div>
      <Typography.Text type="secondary">
        Oldest first. Each applicant&apos;s documents are grouped together.
      </Typography.Text>
      {list.isError && (
        <Alert
          type="error"
          showIcon
          title="Could not load verifications"
          description={errorText(list.error)}
        />
      )}
      <Table<AdminVerificationView>
        rowKey="id"
        columns={columns}
        dataSource={pageGroups.flatMap((g) => g.rows)}
        loading={list.isLoading}
        pagination={false}
        size="middle"
        onRow={(v) => ({ onClick: () => openRow(v), style: { cursor: 'pointer' } })}
      />
      {groups.length > GROUPS_PER_PAGE && (
        <Pagination
          align="end"
          current={currentPage}
          pageSize={GROUPS_PER_PAGE}
          total={groups.length}
          showSizeChanger={false}
          showTotal={(total) => `${total} applicants`}
          onChange={setPage}
        />
      )}

      <Drawer
        title={selected ? `${enumLabel(selected.kind)} — ${applicantLabel(selected)}` : ''}
        open={selected !== null}
        onClose={closeAll}
        size="large"
        destroyOnHidden
        extra={selected && <DecisionButtons verification={selected} onDecide={setDecision} />}
      >
        {selected && (
          <Space orientation="vertical" size="large" className="w-full">
            <ApplicantProfile verification={selected} />
            {selected.provider === 'DIDIT' && <DiditNotice verification={selected} />}
            <Descriptions size="small" column={1} title="Applicant">
              <Descriptions.Item label="Legal name">
                {selected.applicant.fullName ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Phone">{selected.applicant.phone ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Role">
                {enumLabel(selected.applicant.role)}
              </Descriptions.Item>
              <Descriptions.Item label="Submitted">
                {format(new Date(selected.createdAt), DATE_FMT)}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selected.status]}>{enumLabel(selected.status)}</Tag>
              </Descriptions.Item>
              {selected.reviewedAt && (
                <Descriptions.Item label="Decided">
                  {formatDateTime(selected.reviewedAt)} by {decidedByLabel(selected)}
                </Descriptions.Item>
              )}
              {selected.note && <Descriptions.Item label="Note">{selected.note}</Descriptions.Item>}
              {selected.rejectionReason && (
                <Descriptions.Item label="Rejection reason">
                  {selected.rejectionReason}
                </Descriptions.Item>
              )}
              {selected.taxIdNumber && (
                <Descriptions.Item label="Tax registration no.">
                  <Typography.Text copyable={{ text: selected.taxIdNumber }}>
                    {formatTaxIdNumber(selected.taxIdNumber)}
                  </Typography.Text>
                </Descriptions.Item>
              )}
              {selected.referenceNumber && (
                <Descriptions.Item label="Reference #">
                  {selected.referenceNumber}
                </Descriptions.Item>
              )}
            </Descriptions>
            {selected.profile?.kind === 'PRODUCER' && (
              <Descriptions
                size="small"
                column={1}
                title="Business verification"
                data-testid="producer-case"
              >
                <Descriptions.Item label="Entity">
                  {enumLabel(selected.profile.entityType)}
                </Descriptions.Item>
                <Descriptions.Item label="Whole case">
                  <ProducerCaseSummary
                    entityType={selected.profile.entityType}
                    summary={selected.profile.verificationSummary}
                  />
                </Descriptions.Item>
              </Descriptions>
            )}
            <div>
              <Typography.Title level={5}>
                {isVerificationLinkKind(selected.kind) ? 'Link' : 'Document'}
              </Typography.Title>
              {selected.provider === 'DIDIT' ? (
                <Typography.Text type="secondary">
                  Documents and selfies are processed by Didit. ON-SET stores the result only.
                </Typography.Text>
              ) : (
                <DocumentViewer verification={selected} />
              )}
            </div>
          </Space>
        )}
      </Drawer>

      <Modal
        title="Approve verification"
        open={decision === 'approve'}
        onCancel={() => setDecision(null)}
        onOk={onApprove}
        okText="Approve"
        okButtonProps={{ loading: approve.isPending }}
        destroyOnHidden
      >
        <Form form={approveForm} layout="vertical" preserve={false}>
          {referenceUse === 'none' ? (
            selected && (
              <Typography.Paragraph type="secondary" className="!mb-0">
                {enumLabel(selected.kind)} is a personal ID: its number is never recorded, so there
                is no reference number to enter.
              </Typography.Paragraph>
            )
          ) : (
            <Form.Item
              name="referenceNumber"
              label="Reference number (optional)"
              extra={REFERENCE_HELP[referenceUse]}
              rules={[{ max: VERIFICATION_REFERENCE_MAX_LENGTH }]}
            >
              <Input maxLength={VERIFICATION_REFERENCE_MAX_LENGTH} />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <Modal
        title="Reject verification"
        open={decision === 'reject'}
        onCancel={() => setDecision(null)}
        onOk={onReject}
        okText="Reject"
        okButtonProps={{ danger: true, loading: reject.isPending }}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary">
          The document is destroyed on decision; the applicant must recapture. Be specific enough to
          act on blind.
        </Typography.Paragraph>
        <Form form={rejectForm} layout="vertical" preserve={false}>
          <Form.Item name="reason" label="Reason" rules={reasonRules()}>
            <Input.TextArea rows={4} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

/**
 * Approve / Reject, exactly as the API allows them (see decisions.ts): a
 * producer's Didit row can be rejected at once but approved only after a live
 * pass, so Approve stays visible and disabled until then.
 */
function DecisionButtons({
  verification,
  onDecide,
}: {
  verification: AdminVerificationView;
  onDecide: (decision: 'approve' | 'reject') => void;
}) {
  const allowed = decisionAvailability(verification);
  if (!allowed.show) return null;
  const approveButton = (
    <Button
      type="primary"
      icon={<CheckOutlined />}
      disabled={!allowed.canApprove}
      onClick={() => onDecide('approve')}
    >
      Approve
    </Button>
  );
  return (
    <Space>
      <Button
        danger
        icon={<CloseOutlined />}
        disabled={!allowed.canReject}
        onClick={() => onDecide('reject')}
      >
        Reject
      </Button>
      {allowed.approveBlockedReason ? (
        <Tooltip title={allowed.approveBlockedReason}>{approveButton}</Tooltip>
      ) : (
        approveButton
      )}
    </Space>
  );
}

/** What a Didit row means for this reviewer: talents' checks decide themselves, producers' wait. */
function DiditNotice({ verification }: { verification: AdminVerificationView }) {
  const providerStatus = `Didit status: ${verification.providerStatus ?? 'Pending'}.`;
  if (!isFiledByProducer(verification)) {
    const sandbox = verification.providerEnvironment === 'sandbox';
    return (
      <Alert
        type={sandbox ? 'warning' : 'info'}
        showIcon
        title={sandbox ? 'Didit sandbox — simulated result' : 'Didit camera verification'}
        description={`${providerStatus} Review cases in the Didit console; results sync automatically. Sandbox approvals do not grant a verified identity badge.`}
      />
    );
  }
  const live = verification.providerEnvironment === 'live';
  const { approveBlockedReason } = decisionAvailability(verification);
  const guidance =
    verification.status !== 'PENDING'
      ? ''
      : (approveBlockedReason ??
        'Didit has passed this check live: compare it with the profile, then approve or reject.');
  return (
    <Alert
      type={live ? 'info' : 'warning'}
      showIcon
      title={live ? "Producer's Didit identity check" : 'Didit sandbox — cannot verify a producer'}
      description={`${providerStatus} For a producer a Didit pass is evidence for your review, not the decision. ${guidance}`.trim()}
    />
  );
}

/**
 * UX phase B7: on a guardian-managed child's profile the ID under review is
 * the guardian's, while the profile's name, photo and date of birth are the
 * child's.
 */
const GUARDIAN_MANAGED_COPY =
  "The ID under review is the guardian's: compare it with the guardian's name. The date of birth above is the child's. Approving it approves the guardian's consent.";

/** Who the document should match: the profile's name, photo and DOB. */
function ApplicantProfile({ verification }: { verification: AdminVerificationView }) {
  const profile = verification.profile;
  if (!profile) {
    return (
      <Alert type="warning" showIcon title="This account has no profile to compare against." />
    );
  }
  return (
    <Space orientation="vertical" size="middle" className="w-full">
      <Space align="start" size="middle" data-testid="applicant-profile">
        <Avatar shape="square" size={72} src={profile.photoUrl ?? undefined}>
          {profile.displayName.charAt(0)}
        </Avatar>
        <Space orientation="vertical" size={0}>
          <Typography.Text strong>{profile.displayName}</Typography.Text>
          {profile.kind === 'TALENT' && (
            <Typography.Text type="secondary">
              Born {formatCalendarDate(profile.dob)}
            </Typography.Text>
          )}
          <Link href={`/users/${verification.applicant.userId}`}>Open profile</Link>
        </Space>
      </Space>
      {profile.guardianManaged && (
        <Alert
          type="info"
          showIcon
          title={`Guardian-managed minor · Guardian: ${profile.guardianName ?? '—'}`}
          description={GUARDIAN_MANAGED_COPY}
          data-testid="guardian-managed"
        />
      )}
    </Space>
  );
}

export default function VerificationsPage() {
  return (
    <Suspense>
      <VerificationsQueue />
    </Suspense>
  );
}
