/** @jsxImportSource react */
/* The whole pages that an application is made of, for the pictures. */
import {
  AccountPattern, AuditPattern, DashboardEditorPattern, DashboardPattern, JobsPattern, ListPattern, RecordPattern, ReportPattern,
  RolesPattern, SecondFactorPattern, SettingsPattern, SignInPattern, SplitViewPattern, TextsPattern, UsersPattern,
} from '../site/groups/patterns/samples';
import type { Example } from './main';

const ready = { state: 'ready' };

export const patterns: Record<string, Example> = {
  'pattern-dashboard': t => <DashboardPattern t={t} values={ready} />,
  'pattern-list': t => <ListPattern t={t} values={ready} />,
  'pattern-record': t => <RecordPattern t={t} values={ready} />,
  'pattern-split': t => <SplitViewPattern t={t} values={ready} />,
  'pattern-settings': t => <SettingsPattern t={t} values={ready} />,
  'pattern-users': t => <UsersPattern t={t} values={ready} />,
  'pattern-roles': t => <RolesPattern t={t} values={ready} />,
  'pattern-texts': t => <TextsPattern t={t} values={ready} />,
  'pattern-audit': t => <AuditPattern t={t} values={ready} />,
  'pattern-sign-in': t => <SignInPattern t={t} values={{ step: 'password' }} />,
  'pattern-second-factor': t => <SecondFactorPattern t={t} values={ready} />,
  'pattern-account': t => <AccountPattern t={t} values={ready} />,
  'pattern-report': t => <ReportPattern t={t} values={ready} />,
  'pattern-dashboard-editor': t => <DashboardEditorPattern t={t} values={ready} />,
  'pattern-jobs': t => <JobsPattern t={t} values={ready} />,
};
