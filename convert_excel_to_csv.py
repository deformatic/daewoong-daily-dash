#!/usr/bin/env python3
"""
엑셀 파일을 CSV로 변환하는 스크립트
ref-docs/ 디렉토리의 모든 .xlsx 파일을 CSV로 변환합니다.
각 시트는 별도의 CSV 파일로 저장됩니다.
"""

import os
import pandas as pd
from pathlib import Path

def convert_excel_to_csv(excel_path, output_dir=None):
    """
    엑셀 파일을 CSV로 변환합니다.
    
    Args:
        excel_path: 변환할 엑셀 파일 경로
        output_dir: 출력 디렉토리 (None이면 엑셀 파일과 같은 디렉토리)
    """
    excel_path = Path(excel_path)
    
    if not excel_path.exists():
        print(f"파일을 찾을 수 없습니다: {excel_path}")
        return
    
    if output_dir is None:
        output_dir = excel_path.parent
    else:
        output_dir = Path(output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)
    
    try:
        # 엑셀 파일의 모든 시트 읽기
        excel_file = pd.ExcelFile(excel_path)
        
        print(f"\n변환 중: {excel_path.name}")
        print(f"  시트 개수: {len(excel_file.sheet_names)}")
        
        # 각 시트를 CSV로 변환
        for sheet_name in excel_file.sheet_names:
            df = pd.read_excel(excel_file, sheet_name=sheet_name)
            
            # CSV 파일명 생성 (시트명 포함)
            base_name = excel_path.stem
            if len(excel_file.sheet_names) > 1:
                # 여러 시트가 있는 경우 시트명을 파일명에 포함
                csv_filename = f"{base_name}_{sheet_name}.csv"
            else:
                # 시트가 하나인 경우 시트명 생략
                csv_filename = f"{base_name}.csv"
            
            csv_path = output_dir / csv_filename
            
            # CSV로 저장 (인코딩: utf-8-sig로 BOM 포함하여 Excel에서 한글 깨짐 방지)
            df.to_csv(csv_path, index=False, encoding='utf-8-sig')
            print(f"  ✓ {csv_filename} 생성 완료 ({len(df)} 행)")
        
        print(f"  완료: {excel_path.name}")
        
    except Exception as e:
        print(f"  ✗ 오류 발생: {excel_path.name}")
        print(f"    {str(e)}")


def main():
    """ref-docs/ 디렉토리의 모든 엑셀 파일을 CSV로 변환"""
    script_dir = Path(__file__).parent
    ref_docs_dir = script_dir / "ref-docs"
    
    if not ref_docs_dir.exists():
        print(f"디렉토리를 찾을 수 없습니다: {ref_docs_dir}")
        return
    
    # .xlsx 파일 찾기
    excel_files = list(ref_docs_dir.glob("*.xlsx"))
    
    if not excel_files:
        print(f"엑셀 파일을 찾을 수 없습니다: {ref_docs_dir}")
        return
    
    print(f"총 {len(excel_files)}개의 엑셀 파일을 찾았습니다.")
    print("=" * 60)
    
    # 각 엑셀 파일 변환
    for excel_file in excel_files:
        convert_excel_to_csv(excel_file)
    
    print("\n" + "=" * 60)
    print("모든 변환이 완료되었습니다!")


if __name__ == "__main__":
    main()
