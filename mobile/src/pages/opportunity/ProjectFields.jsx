/**
 * ProjectFields - 商机项目类型联动字段（与后台 SupportProjectFields / CompactProjectFields 一致）
 * 支撑型（businessTypes 含 1）：业务类型*、服务岗位类型*、需求人员总规模* 等；
 * 紧密型（含 2）：业务类型*、经济责任承担* 等。附件只记文件名
 */
import { Input, TextArea } from 'antd-mobile'
import FormGroup from '@/components/form/FormGroup'
import FormRow from '@/components/form/FormRow'
import OptionPicker from '@/components/common/OptionPicker'
import TreePicker from '@/components/common/TreePicker'
import FilePicker from '@/components/common/FilePicker'
import { CHINA_REGIONS } from '@admin/utils/constants/chinaRegion'
import { LABOR_SERVICE_OPTIONS, SERVICE_POST_OPTIONS, SUBCONTRACT_OPTIONS, ECONOMIC_RESP_OPTIONS } from '@/api/opportunity'

/** 单个文件名字段（原型只记文件名） */
function SingleFile({ value, onChange, accept }) {
  return <FilePicker value={value ? [value] : []} onChange={(list) => onChange(list.length ? list[list.length - 1] : '')} max={1} accept={accept} toItem={(f) => f.name} camera={false} />
}

/** 文本输入行 */
const TextRow = ({ label, value, onChange, max = 100, placeholder }) => (
  <FormRow label={label}>
    <Input value={value || ''} onChange={onChange} maxLength={max} placeholder={placeholder} clearable />
  </FormRow>
)

/** 多行文本行（可带附件），上下排 */
const AreaRow = ({ label, value, onChange, placeholder, file, onFile }) => (
  <FormRow label={label} vertical>
    <TextArea value={value || ''} onChange={onChange} maxLength={300} showCount placeholder={placeholder} autoSize={{ minRows: 2, maxRows: 6 }} />
    {onFile && <div style={{ marginTop: 8 }}><SingleFile value={file} onChange={onFile} /></div>}
  </FormRow>
)

/**
 * 支撑型字段
 * @param {{value:object, onChange:(v:object)=>void, errors:object}} props
 */
export function SupportFieldsForm({ value, onChange, errors = {} }) {
  const set = (k) => (v) => onChange({ ...value, [k]: v })
  return (
    <FormGroup title="支撑型/自营型项目信息">
      <FormRow label="业务类型" required error={errors.laborServiceTypes}>
        <OptionPicker multiple options={LABOR_SERVICE_OPTIONS} value={value.laborServiceTypes} onChange={set('laborServiceTypes')} placeholder="请选择服务类型" title="业务类型" />
      </FormRow>
      <FormRow label="服务岗位类型" required error={errors.servicePostTypes}>
        <OptionPicker multiple options={SERVICE_POST_OPTIONS} value={value.servicePostTypes} onChange={set('servicePostTypes')} placeholder="请选择岗位类型" title="服务岗位类型" />
      </FormRow>
      <FormRow label="需求人员总规模" required error={errors.staffScale}>
        <Input type="number" inputMode="numeric" value={value.staffScale == null ? '' : String(value.staffScale)} onChange={(v) => set('staffScale')(v === '' ? null : Math.max(0, Math.floor(Number(v) || 0)))} placeholder="人数" />
      </FormRow>
      <TextRow label="人员到岗周期要求" value={value.arrivalPeriod} onChange={set('arrivalPeriod')} placeholder="如：签约后 15 个工作日内到岗" />
      <TextRow label="服务合同周期" value={value.serviceContractPeriod} onChange={set('serviceContractPeriod')} placeholder="如：1 年，可续签" />
      <AreaRow label="社保公积金缴纳要求" value={value.socialSecurityReq} onChange={set('socialSecurityReq')} placeholder="说明社保、公积金缴纳基数与比例要求" />
      <AreaRow label="薪酬福利标准" value={value.salaryStandard} onChange={set('salaryStandard')} placeholder="说明薪酬结构与福利标准" file={value.salaryStandardFile} onFile={set('salaryStandardFile')} />
      <AreaRow label="人员管理要求" value={value.staffMgmtReq} onChange={set('staffMgmtReq')} placeholder="说明考勤、考核、退换人等管理要求" file={value.staffMgmtFile} onFile={set('staffMgmtFile')} />
      <FormRow label="项目服务地点">
        <TreePicker multiple data={CHINA_REGIONS} value={value.serviceLocations} onChange={set('serviceLocations')} placeholder="选择省 / 市，可多选" title="项目服务地点" />
      </FormRow>
      <TextRow label="要求驻点服务人数" value={value.stationedStaffCount} onChange={set('stationedStaffCount')} placeholder="如：广州驻点 5 人" />
    </FormGroup>
  )
}

/**
 * 紧密型字段
 * @param {{value:object, onChange:(v:object)=>void, errors:object}} props
 */
export function CompactFieldsForm({ value, onChange, errors = {} }) {
  const set = (k) => (v) => onChange({ ...value, [k]: v })
  return (
    <FormGroup title="紧密型项目信息">
      <FormRow label="业务类型" required error={errors.subcontractTypes}>
        <OptionPicker multiple options={SUBCONTRACT_OPTIONS} value={value.subcontractTypes} onChange={set('subcontractTypes')} />
      </FormRow>
      <FormRow label="项目地点">
        <TreePicker multiple data={CHINA_REGIONS} value={value.projectLocations} onChange={set('projectLocations')} placeholder="选择省 / 市，可多选" title="项目地点" />
      </FormRow>
      <TextRow label="项目总工期" value={value.totalDuration} onChange={set('totalDuration')} placeholder="如：180 个日历天" />
      <FormRow label="核心工程量清单" vertical>
        <SingleFile value={value.engineeringListFile} onChange={set('engineeringListFile')} accept=".pdf,.xls,.xlsx" />
      </FormRow>
      <AreaRow label="工程质量验收标准" value={value.qualityStandard} onChange={set('qualityStandard')} placeholder="说明验收标准与依据规范" file={value.qualityStandardFile} onFile={set('qualityStandardFile')} />
      <FormRow label="经济责任承担" required error={errors.economicResponsibility}>
        <OptionPicker options={ECONOMIC_RESP_OPTIONS} value={value.economicResponsibility} onChange={set('economicResponsibility')} />
      </FormRow>
    </FormGroup>
  )
}
