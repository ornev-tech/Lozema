/** @jsxImportSource react */
/* Each pattern in the frame of an application. The frame is not part of the shown code. */
import type { ComponentType } from 'react';
import type { Example } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import './style.css';
import { chooseLanguage, Frame, type PageId } from '../shell/Frame';
import { AccountPage } from './AccountPage';
import { AuditPage } from './AuditPage';
import { Dashboard } from './Dashboard';
import { DashboardEditor } from './DashboardEditor';
import { JobsPage } from './JobsPage';
import { ListPage } from './ListPage';
import type { PatternProps, State } from './PageState';
import { RecordPage } from './RecordPage';
import { ReportPage } from './ReportPage';
import { RolesPage } from './RolesPage';
import { SecondFactorPage } from './SecondFactorPage';
import { SettingsPage } from './SettingsPage';
import { SignInPage } from './SignInPage';
import { SplitView } from './SplitView';
import { TextsPage } from './TextsPage';
import { UsersPage } from './UsersPage';

const inFrame = (Pattern: ComponentType<PatternProps>, current: PageId): Example => {
  /* Another state is another visit. */
  const Page: Example = ({ t, values }) => <Frame t={t} current={current}><Pattern key={values['state'] as State} t={t} {...values} /></Frame>;
  return Page;
};

export const DashboardPattern: Example = inFrame(Dashboard, 'dashboard');
export const ListPattern: Example = inFrame(ListPage, 'orders');
export const RecordPattern: Example = inFrame(RecordPage, 'products');
export const SplitViewPattern: Example = inFrame(SplitView, 'orders');
export const SettingsPattern: Example = inFrame(SettingsPage, 'settings');
export const UsersPattern: Example = inFrame(UsersPage, 'users');
export const RolesPattern: Example = inFrame(RolesPage, 'roles');
export const TextsPattern: Example = inFrame(TextsPage, 'texts');
export const AuditPattern: Example = inFrame(AuditPage, 'audit');
export const SignInPattern: Example = ({ t, values }) => <SignInPage key={String(values['step'])} t={t} start={values['step'] as 'password'} onLanguage={() => chooseLanguage(t('en', 'ar'))} />;
export const SecondFactorPattern: Example = inFrame(SecondFactorPage, 'account');
export const AccountPattern: Example = inFrame(AccountPage, 'account');
export const ReportPattern: Example = inFrame(ReportPage, 'reports');
export const DashboardEditorPattern: Example = inFrame(DashboardEditor, 'dashboard');
export const JobsPattern: Example = inFrame(JobsPage, 'jobs');
