import { HeadlineCell as HeadlineCell_82d45031ba630664b60abac07ecd5b29 } from '../../../components/admin/cells'
import { HeadlineCounter as HeadlineCounter_48867ee1d6776aa0b9ea8f4398377e82 } from '../../../components/admin/EditorHelp'
import { ExplainerGuide as ExplainerGuide_4f0fd8c829679be6f764d88b62775bc7 } from '../../../components/admin/ExplainerGuide'
import { OriginNote as OriginNote_e96c7741ae91922aaa64eee01781008e } from '../../../components/admin/OriginNote'
import { RscEntryLexicalCell as RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { RscEntryLexicalField as RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { LexicalDiffComponent as LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e } from '@payloadcms/richtext-lexical/rsc'
import { ParagraphFeatureClient as ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { HeadingFeatureClient as HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { BoldFeatureClient as BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { ItalicFeatureClient as ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { SuperscriptFeatureClient as SuperscriptFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { UnorderedListFeatureClient as UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { OrderedListFeatureClient as OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { LinkFeatureClient as LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { FixedToolbarFeatureClient as FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { InlineToolbarFeatureClient as InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { BlocksFeatureClient as BlocksFeatureClient_e70f5e05f09f93e00b997edb1ef0c864 } from '@payloadcms/richtext-lexical/client'
import { SharePreview as SharePreview_48867ee1d6776aa0b9ea8f4398377e82 } from '../../../components/admin/EditorHelp'
import { WorkflowPanel as WorkflowPanel_2f4e09647b17ee01f091b0106a1ed65d } from '../../../components/admin/WorkflowPanel'
import { Checklist as Checklist_48867ee1d6776aa0b9ea8f4398377e82 } from '../../../components/admin/EditorHelp'
import { StageCell as StageCell_82d45031ba630664b60abac07ecd5b29 } from '../../../components/admin/cells'
import { StoryTabs as StoryTabs_a99baa7dcc5ee936291a02eac60911c8 } from '../../../components/admin/StoryTabs'
import { Nothing as Nothing_e2b1b0e7fee819dbb082017850c6ef2a } from '../../../components/admin/Nothing'
import { StoryPicker as StoryPicker_d26428a5df7334edc78815d71f0d98b8 } from '../../../components/admin/StoryPicker'
import { NeededCell as NeededCell_82d45031ba630664b60abac07ecd5b29 } from '../../../components/admin/cells'
import { ExportButton as ExportButton_a516ab6aef4dc083393436d4a51f8fcb } from '../../../components/admin/ExportButton'
import { SecondStepPanel as SecondStepPanel_6dfaa22743b97a75e21be78ccafb49dd } from '../../../components/admin/SecondStepPanel'
import { BlockLabel as BlockLabel_d25fbb00d7c9b2d410e48cb1e1bdbb90 } from '../../../components/admin/HomeBlocks'
import { HomePreview as HomePreview_d25fbb00d7c9b2d410e48cb1e1bdbb90 } from '../../../components/admin/HomeBlocks'
import { Nav as Nav_965175d01b56876a09418037afb35340 } from '../../../components/admin/Nav'
import { Icon as Icon_81fda60f3e3709e861f40982a767707d } from '../../../components/admin/Brand'
import { Logo as Logo_81fda60f3e3709e861f40982a767707d } from '../../../components/admin/Brand'
import { HeaderActions as HeaderActions_c9fcc4e841a7b22678cf4272fdcd73be } from '../../../components/admin/HeaderActions'
import { LanguageSwitch as LanguageSwitch_c9fcc4e841a7b22678cf4272fdcd73be } from '../../../components/admin/HeaderActions'
import { GuideProvider as GuideProvider_1c0a96d5cda4a6061a577337ce8d25a2 } from '../../../components/admin/GuideTour'
import { PasswordEyes as PasswordEyes_a834dd1a0a42bda0823366184ff2ea51 } from '../../../components/admin/PasswordEye'
import { Dashboard as Dashboard_16b88e9b8c48e393fa86591406efd08f } from '../../../components/admin/Dashboard'
import { GuidePage as GuidePage_6d16e0bf81a2e0945963b87ba03c20c3 } from '../../../components/admin/GuidePage'
import { LoginPage as LoginPage_4e7073229f1181edee11206e036ee83d } from '../../../components/admin/TwoStepLogin'
import { ResetPage as ResetPage_4e7073229f1181edee11206e036ee83d } from '../../../components/admin/TwoStepLogin'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "/components/admin/cells#HeadlineCell": HeadlineCell_82d45031ba630664b60abac07ecd5b29,
  "/components/admin/EditorHelp#HeadlineCounter": HeadlineCounter_48867ee1d6776aa0b9ea8f4398377e82,
  "/components/admin/ExplainerGuide#ExplainerGuide": ExplainerGuide_4f0fd8c829679be6f764d88b62775bc7,
  "/components/admin/OriginNote#OriginNote": OriginNote_e96c7741ae91922aaa64eee01781008e,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalCell": RscEntryLexicalCell_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#RscEntryLexicalField": RscEntryLexicalField_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/rsc#LexicalDiffComponent": LexicalDiffComponent_44fe37237e0ebf4470c9990d8cb7b07e,
  "@payloadcms/richtext-lexical/client#ParagraphFeatureClient": ParagraphFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#HeadingFeatureClient": HeadingFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#BoldFeatureClient": BoldFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#ItalicFeatureClient": ItalicFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#SuperscriptFeatureClient": SuperscriptFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#UnorderedListFeatureClient": UnorderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#OrderedListFeatureClient": OrderedListFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#LinkFeatureClient": LinkFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#FixedToolbarFeatureClient": FixedToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#InlineToolbarFeatureClient": InlineToolbarFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "@payloadcms/richtext-lexical/client#BlocksFeatureClient": BlocksFeatureClient_e70f5e05f09f93e00b997edb1ef0c864,
  "/components/admin/EditorHelp#SharePreview": SharePreview_48867ee1d6776aa0b9ea8f4398377e82,
  "/components/admin/WorkflowPanel#WorkflowPanel": WorkflowPanel_2f4e09647b17ee01f091b0106a1ed65d,
  "/components/admin/EditorHelp#Checklist": Checklist_48867ee1d6776aa0b9ea8f4398377e82,
  "/components/admin/cells#StageCell": StageCell_82d45031ba630664b60abac07ecd5b29,
  "/components/admin/StoryTabs#StoryTabs": StoryTabs_a99baa7dcc5ee936291a02eac60911c8,
  "/components/admin/Nothing#Nothing": Nothing_e2b1b0e7fee819dbb082017850c6ef2a,
  "/components/admin/StoryPicker#StoryPicker": StoryPicker_d26428a5df7334edc78815d71f0d98b8,
  "/components/admin/cells#NeededCell": NeededCell_82d45031ba630664b60abac07ecd5b29,
  "/components/admin/ExportButton#ExportButton": ExportButton_a516ab6aef4dc083393436d4a51f8fcb,
  "/components/admin/SecondStepPanel#SecondStepPanel": SecondStepPanel_6dfaa22743b97a75e21be78ccafb49dd,
  "/components/admin/HomeBlocks#BlockLabel": BlockLabel_d25fbb00d7c9b2d410e48cb1e1bdbb90,
  "/components/admin/HomeBlocks#HomePreview": HomePreview_d25fbb00d7c9b2d410e48cb1e1bdbb90,
  "/components/admin/Nav#Nav": Nav_965175d01b56876a09418037afb35340,
  "/components/admin/Brand#Icon": Icon_81fda60f3e3709e861f40982a767707d,
  "/components/admin/Brand#Logo": Logo_81fda60f3e3709e861f40982a767707d,
  "/components/admin/HeaderActions#HeaderActions": HeaderActions_c9fcc4e841a7b22678cf4272fdcd73be,
  "/components/admin/HeaderActions#LanguageSwitch": LanguageSwitch_c9fcc4e841a7b22678cf4272fdcd73be,
  "/components/admin/GuideTour#GuideProvider": GuideProvider_1c0a96d5cda4a6061a577337ce8d25a2,
  "/components/admin/PasswordEye#PasswordEyes": PasswordEyes_a834dd1a0a42bda0823366184ff2ea51,
  "/components/admin/Dashboard#Dashboard": Dashboard_16b88e9b8c48e393fa86591406efd08f,
  "/components/admin/GuidePage#GuidePage": GuidePage_6d16e0bf81a2e0945963b87ba03c20c3,
  "/components/admin/TwoStepLogin#LoginPage": LoginPage_4e7073229f1181edee11206e036ee83d,
  "/components/admin/TwoStepLogin#ResetPage": ResetPage_4e7073229f1181edee11206e036ee83d,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24
}
