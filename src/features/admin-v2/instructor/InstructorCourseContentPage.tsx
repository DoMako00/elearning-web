import { useMemo, useRef, useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ChevronDown, ChevronUp, FileCheck2, FileText, Folder, GripVertical, Lock, Plus, Search, Trash2, Upload, UploadCloud, Video } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";
import { useAdminV2 } from "../layout/AdminV2Layout";
import { createStructureRecord, listStructure, updateStructureRecord, type BrandCourse, type StructureEntity, type StructureItem } from "../api/adminAcademicApi";
import { createLessonResource, createMediaAsset, listContentReviewRequests, listLessonMedia, listLessonResources, submitContentReview, uploadAndVerifyMedia, type ContentReviewRequestDto } from "../api/adminContentApi";
import { lessonFileType, readVideoDuration } from "../api/uploadFileMetadata";
import type { BrandAccess } from "../api/adminAcademicApi";
import { getWorkspaceCopy } from "../copy/workspace-copy";
import { friendlyError, type FriendlyErrorInfo } from "../utils/friendlyError";
import { FriendlyErrorNotice } from "../shared/FriendlyErrorNotice";
import "./instructor-course-builder.css";

export function InstructorCourseContentPage() {
  const { courseId = "" } = useParams();
  const { workspace } = useAdminV2();
  const copy = getWorkspaceCopy(workspace.workspace);
  const queryClient = useQueryClient();
  const course = workspace.courses.find(item => item.id === courseId);
  const brand = course ? workspace.brands.find(item => item.id === course.brandId) : undefined;
  const apiBrand:BrandAccess|undefined = brand ? { id:brand.id,code:brand.code,name:brand.name,status:"active",allowedAcademicInstitutions:[] } : undefined;
  const apiCourse:BrandCourse|undefined = course ? { id:course.id,brandId:course.brandId,code:course.code,title:course.title,status:course.status as BrandCourse["status"],classification:"academic_module_offering",cataloguePresentation:"module_based",academicInstitutionId:course.academicInstitutionId,academicModuleId:course.academicModuleId,version:1,updatedAt:new Date().toISOString() } : undefined;
  const structure = useQuery({ queryKey:["instructor","course-content",courseId], queryFn:()=>listStructure(course!.brandId,course!.id), enabled:Boolean(course), retry:1 });
  const reviews = useQuery({ queryKey:["admin","content-review-requests"], queryFn:({signal})=>listContentReviewRequests(signal), enabled:Boolean(course) });
  const [selectedLessonId,setSelectedLessonId]=useState("");
  const [chapterTitle,setChapterTitle]=useState("");
  const [lessonTitle,setLessonTitle]=useState("");
  const [lessonDescription,setLessonDescription]=useState("");
  const [resourceTitle,setResourceTitle]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [uploadProgress,setUploadProgress]=useState<number|null>(null);
  const fileInputRef=useRef<HTMLInputElement>(null);
  const draggedLessonRef=useRef("");
  const [notice,setNotice]=useState("");
  const [treeSearch,setTreeSearch]=useState("");
  const [creating,setCreating]=useState<"chapter"|"lesson"|null>(null);
  const [collapsed,setCollapsed]=useState<Set<string>>(()=>new Set());
  const [draggingLessonId,setDraggingLessonId]=useState("");
  const [dropTargetLessonId,setDropTargetLessonId]=useState("");
  const [errorInfo,setErrorInfo]=useState<FriendlyErrorInfo|null>(null);
  const chapters=structure.data?.chapters.filter(item=>item.status!=="archived")??[];
  const lessons=structure.data?.lessons.filter(item=>item.status!=="archived"&&chapters.some(chapter=>chapter.id===item.courseChapterId))??[];
  const selectedLesson=lessons.find(item=>item.id===selectedLessonId)??lessons[0];
  const selectedChapter=chapters.find(item=>item.id===selectedLesson?.courseChapterId);
  const resources=useQuery({queryKey:["instructor","lesson-resources",courseId,selectedLesson?.id],queryFn:()=>listLessonResources(course!.brandId,course!.id),enabled:Boolean(course&&selectedLesson)});
  const lessonResources=resources.data?.filter(item=>item.courseLessonId===selectedLesson?.id)??[];
  const courseReviews=useMemo(()=>reviews.data?.items.filter(item=>item.courseId===courseId)??[],[reviews.data?.items,courseId]);
  const reviewByTarget=new Map<string,ContentReviewRequestDto>(courseReviews.map(item=>[item.targetId,item]));
  const refresh=async()=>{await Promise.all([queryClient.invalidateQueries({queryKey:["instructor","course-content",courseId]}),queryClient.invalidateQueries({queryKey:["instructor","lesson-resources",courseId]}),queryClient.invalidateQueries({queryKey:["admin","content-review-requests"]})]);};

  const archiveStructure=useMutation({mutationFn:async({entity,item}:{entity:StructureEntity;item:StructureItem})=>{
    if(!course)throw new Error("Course is unavailable. Reload and try again.");
    const latest=await listStructure(course.brandId,course.id);
    const current=latest[entity].find(entry=>entry.id===item.id);
    if(!current||current.status!=="draft")throw new Error("This item is no longer a draft. Reload the course structure.");
    if(entity==="chapters"){
      const children=latest.lessons.filter(entry=>entry.courseChapterId===item.id);
      if(children.some(entry=>entry.status==="published"))throw new Error("This chapter contains published lessons. Contact an administrator before archiving it.");
      const inventories=await Promise.all(children.map(lesson=>listLessonMedia({brand:{id:course.brandId},course:{id:course.id},lesson})));
      if(inventories.some(inventory=>inventory.assets.length>0))throw new Error("This chapter contains files or upload records. Contact an administrator before archiving it.");
    }
    await updateStructureRecord(course.brandId,course.id,entity,item.id,{status:"archived",expectedVersion:current.version,reason:`Instructor archived a ${entity==="chapters"?"chapter":"lesson"} draft`});
  },onSuccess:async(_,variables)=>{setErrorInfo(null);setNotice(`${variables.entity==="chapters"?"Chapter":"Lesson"} archived. Its history is retained.`);await refresh();},onError:e=>setErrorInfo(friendlyError(e))});
  const requestArchive=(entity:StructureEntity,item:StructureItem)=>{
    const kind=entity==="chapters"?"chapter":"lesson";
    if(window.confirm(`Archive "${item.title}"? This ${kind}${entity==="chapters"?" and its lessons":""} will be removed from the active course, while its history is retained. A chapter containing files cannot be archived here.`)){setNotice("");setErrorInfo(null);archiveStructure.mutate({entity,item});}
  };
  const createChapter=useMutation({mutationFn:()=>{if(!course||!chapterTitle.trim())throw new Error("Enter a chapter title.");return createStructureRecord(course.brandId,course.id,"chapters",{title:chapterTitle.trim(),sortOrder:Math.max(0,...chapters.map(item=>item.sortOrder))+1,status:"draft",reason:"Instructor created a course chapter draft"});},onSuccess:async()=>{setChapterTitle("");setNotice("Chapter draft created.");setErrorInfo(null);await refresh();},onError:e=>setErrorInfo(friendlyError(e))});
  const createLesson=useMutation({mutationFn:()=>{if(!course||!selectedChapter||!lessonTitle.trim())throw new Error("Select a chapter and enter a lesson title.");return createStructureRecord(course.brandId,course.id,"lessons",{title:lessonTitle.trim(),description:lessonDescription.trim()||null,courseChapterId:selectedChapter.id,sortOrder:Math.max(0,...lessons.filter(item=>item.courseChapterId===selectedChapter.id).map(item=>item.sortOrder))+1,status:"draft",reason:"Instructor created a course lesson draft"});},onSuccess:async()=>{setLessonTitle("");setLessonDescription("");setNotice("Lesson draft created.");setErrorInfo(null);await refresh();},onError:e=>setErrorInfo(friendlyError(e))});
  const reorderLessons=useMutation({mutationFn:async({chapterId,expectedIds,desiredIds}:{chapterId:string;expectedIds:string[];desiredIds:string[]})=>{
    if(!course)throw new Error("Course is unavailable. Reload and try again.");
    await saveLessonOrder(course.brandId,course.id,chapterId,expectedIds,desiredIds);
  },onSuccess:async()=>{setErrorInfo(null);setNotice("Lesson order saved.");await refresh();},onError:async error=>{setNotice("");setErrorInfo(friendlyError(error));await refresh();}});
  const submitLesson=useMutation({mutationFn:async()=>{if(!course||!selectedLesson)throw new Error("Select a lesson first.");await submitContentReview(course.brandId,course.id,{targetType:"lesson",targetId:selectedLesson.id,reason:"Instructor submitted lesson for Super Admin review."});},onSuccess:async()=>{setErrorInfo(null);setNotice("Lesson submitted for administrator review. Approval publishes the lesson; course and chapter availability are managed separately.");await refresh();},onError:e=>setErrorInfo(friendlyError(e))});
  const uploadResource=useMutation({mutationFn:async()=>{
    setUploadProgress(null);
    if(!course||!apiBrand||!apiCourse||!selectedLesson||!selectedChapter)throw new Error("Select an active lesson first.");
    if(!file||!resourceTitle.trim())throw new Error("Choose a video or PDF and enter its title.");
    const fileType=lessonFileType(file);
    if(!fileType)throw new Error("Only PDF and MP4 files are accepted.");
    if(file.size===0)throw new Error("This file is empty. Choose a file with content.");
    const seconds=fileType==="video"?await readVideoDuration(file):undefined;
    const scope={brand:apiBrand,course:apiCourse,chapter:selectedChapter,lesson:selectedLesson} as const;
    const media=await listLessonMedia({brand:apiBrand,course:apiCourse,lesson:selectedLesson});
    if(media.uploadPolicy.maxUploadBytes!==null&&file.size>media.uploadPolicy.maxUploadBytes)throw new Error("This file exceeds the server's upload size limit.");
    const resourceId=await createLessonResource(scope,resourceTitle.trim(),Math.max(0,...lessonResources.map(item=>item.sortOrder))+1,fileType);
    const asset=await createMediaAsset(scope,resourceId,resourceTitle.trim(),file,seconds);
    await uploadAndVerifyMedia({brand:apiBrand,course:apiCourse,chapter:selectedChapter,lesson:selectedLesson},asset,file,media.uploadPolicy,(uploaded,total)=>setUploadProgress(Math.floor(uploaded/total*100)));
    await submitContentReview(course.brandId,course.id,{targetType:"resource",targetId:resourceId,reason:"Instructor submitted lesson resource for Super Admin review."});
    return resourceId;
  },onSuccess:async()=>{setFile(null);setUploadProgress(null);if(fileInputRef.current)fileInputRef.current.value="";setResourceTitle("");setNotice("File uploaded and verified. It is now waiting for administrator review before students can access it.");setErrorInfo(null);await refresh();},onError:e=>{setUploadProgress(null);setErrorInfo(friendlyError(e));}});

  if(!course)return <Navigate to="/admin/instructor/courses" replace />;
  const q=treeSearch.trim().toLowerCase();
  const matchesLesson=(item:{title:string})=>!q||item.title.toLowerCase().includes(q);
  const lessonRowsForChapter=(chapterId:string)=>lessons.filter(item=>item.courseChapterId===chapterId).sort(compareLessonOrder);
  const structureWritePending=reorderLessons.isPending||archiveStructure.isPending||createLesson.isPending||createChapter.isPending;
  const moveLessonBy=(chapterId:string,lessonId:string,step:-1|1)=>{
    const siblingIds=lessonRowsForChapter(chapterId).map(item=>item.id);
    const from=siblingIds.indexOf(lessonId),to=from+step;
    if(from<0||to<0||to>=siblingIds.length)return;
    const desiredIds=[...siblingIds];
    [desiredIds[from],desiredIds[to]]=[desiredIds[to],desiredIds[from]];
    setNotice("");setErrorInfo(null);reorderLessons.mutate({chapterId,expectedIds:siblingIds,desiredIds});
  };
  const handleLessonDragStart=(event:DragEvent<HTMLButtonElement>,lessonId:string)=>{
    if(q||structureWritePending){event.preventDefault();return;}
    event.dataTransfer.effectAllowed="move";
    event.dataTransfer.setData("text/plain",lessonId);
    draggedLessonRef.current=lessonId;
    setDraggingLessonId(lessonId);
  };
  const handleLessonDragOver=(event:DragEvent<HTMLDivElement>,chapterId:string,lessonId:string)=>{
    const draggedLessonId=draggedLessonRef.current||draggingLessonId;
    if(!draggedLessonId||draggedLessonId===lessonId||q||structureWritePending)return;
    const dragged=lessons.find(item=>item.id===draggedLessonId);
    if(dragged?.courseChapterId!==chapterId)return;
    event.preventDefault();event.dataTransfer.dropEffect="move";setDropTargetLessonId(lessonId);
  };
  const handleLessonDrop=(event:DragEvent<HTMLDivElement>,chapterId:string,targetLessonId:string)=>{
    event.preventDefault();
    const sourceLessonId=event.dataTransfer.getData("text/plain")||draggedLessonRef.current||draggingLessonId;
    const siblingIds=lessonRowsForChapter(chapterId).map(item=>item.id);
    const from=siblingIds.indexOf(sourceLessonId),target=siblingIds.indexOf(targetLessonId);
    if(!q&&!structureWritePending&&from>=0&&target>=0&&from!==target){
      const to=target;
      if(from!==to){const desiredIds=[...siblingIds];const [moved]=desiredIds.splice(from,1);desiredIds.splice(to,0,moved!);setNotice("");setErrorInfo(null);reorderLessons.mutate({chapterId,expectedIds:siblingIds,desiredIds});}
    }
    draggedLessonRef.current="";setDraggingLessonId("");setDropTargetLessonId("");
  };
  const visibleChapters=chapters.filter(chapter=>!q||chapter.title.toLowerCase().includes(q)||lessons.some(item=>item.courseChapterId===chapter.id&&matchesLesson(item)));
  const approvedCount=lessonResources.filter(item=>reviewByTarget.get(item.id)?.status==="approved").length;
  const waitingCount=lessonResources.filter(item=>reviewByTarget.get(item.id)?.status==="submitted").length;
  const returnedCount=lessonResources.filter(item=>reviewByTarget.get(item.id)?.status==="rejected").length;
  const lessonReview=courseReviews.find(item=>item.targetType==="lesson"&&item.targetId===selectedLesson?.id&&String(item.submittedVersion)===String(selectedLesson?.version));
  const toggleChapter=(id:string)=>setCollapsed(current=>{const next=new Set(current);if(next.has(id))next.delete(id);else next.add(id);return next;});
  const openCreate=(mode:"chapter"|"lesson")=>setCreating(current=>current===mode?null:mode);
  return <section className="instructor-course-builder" aria-label={`${course.title} course builder`}>
    <div className="instructor-course-builder__grid">
      <aside className="instructor-course-builder__outline">
        <h2>Course structure</h2>
        <label className="instructor-course-builder__search"><Search size={16} /><input value={treeSearch} onChange={e=>setTreeSearch(e.target.value)} placeholder="Find chapter or lesson" aria-label="Find chapter or lesson" /></label>
        <div className="instructor-course-builder__add-row">
          <button data-instructor-guide-target="chapter-form" type="button" className="is-primary" aria-expanded={creating==="chapter"} onClick={()=>openCreate("chapter")}><Plus size={15} /> Chapter</button>
          <button data-instructor-guide-target="lesson-form" type="button" aria-expanded={creating==="lesson"} disabled={!selectedChapter} title={selectedChapter?undefined:"Create a chapter first"} onClick={()=>openCreate("lesson")}><Plus size={15} /> Lesson</button>
        </div>
        {creating==="chapter"&&<form className="instructor-course-builder__create" onSubmit={e=>{e.preventDefault();createChapter.mutate(undefined,{onSuccess:()=>setCreating(null)});}}><label><span>New chapter</span><input autoFocus value={chapterTitle} onChange={e=>setChapterTitle(e.target.value)} maxLength={240} placeholder="e.g. Introduction" /></label><div><button type="button" onClick={()=>setCreating(null)}>Cancel</button><button type="submit" className="is-primary" disabled={!chapterTitle.trim()||createChapter.isPending}>Add chapter</button></div></form>}
        {creating==="lesson"&&selectedChapter&&<form className="instructor-course-builder__create" onSubmit={e=>{e.preventDefault();createLesson.mutate(undefined,{onSuccess:()=>setCreating(null)});}}><label><span>New lesson in {selectedChapter.title}</span><input autoFocus value={lessonTitle} onChange={e=>setLessonTitle(e.target.value)} maxLength={240} placeholder="Lesson title" /></label><label><span>Lesson summary</span><input value={lessonDescription} onChange={e=>setLessonDescription(e.target.value)} maxLength={2000} placeholder="Optional summary" /></label><div><button type="button" onClick={()=>setCreating(null)}>Cancel</button><button type="submit" className="is-primary" disabled={!lessonTitle.trim()||createLesson.isPending}>Add lesson</button></div></form>}
        {notice && <p role="status" className="instructor-course-builder__notice">{notice}</p>}
        <FriendlyErrorNotice error={errorInfo} />
        <div data-instructor-guide-target="lesson-list" className="instructor-course-builder__tree">
          {structure.isLoading ? <div className="instructor-course-builder__tree-skeleton" role="status" aria-label="Loading course structure">{[0, 1].map(index => <div className="instructor-course-builder__chapter-skeleton" key={index}><BuilderSkeleton width="58%" height="16px" />{index === 0 && <BuilderSkeleton width="82%" height="34px" />}</div>)}</div> : structure.isError ? <FriendlyErrorNotice error={friendlyError(structure.error)} onRetry={() => void structure.refetch()} /> : !chapters.length ? <div className="instructor-course-builder__empty"><BookOpen size={20} /><strong>No chapters yet</strong><span>Add a chapter to start building this course.</span></div> : !visibleChapters.length ? <div className="instructor-course-builder__empty"><Search size={20} /><strong>No matches</strong><span>Try another chapter or lesson name.</span></div> : visibleChapters.map(chapter => { const isOpen=Boolean(q)||!collapsed.has(chapter.id); const chapterLessons=lessonRowsForChapter(chapter.id); return <section key={chapter.id} className="instructor-course-builder__chapter">
            <header><button type="button" className="instructor-course-builder__chapter-toggle" onClick={()=>toggleChapter(chapter.id)} aria-expanded={isOpen} aria-label={`${isOpen?"Collapse":"Expand"} ${chapter.title}`}><ChevronDown size={15} className={isOpen?"":"is-closed"} /></button><Folder size={16} /><strong>{chapter.title}</strong>{chapter.status!=="published"&&<small>{chapter.status}</small>}{chapter.status==="draft"&&<button type="button" className="instructor-course-builder__archive" aria-label={`Archive chapter ${chapter.title}`} title="Archive chapter" disabled={archiveStructure.isPending} onClick={()=>requestArchive("chapters",chapter)}><Trash2 size={15} /></button>}</header>
            {isOpen&&chapterLessons.filter(matchesLesson).map(lesson => {const lessonIndex=chapterLessons.findIndex(item=>item.id===lesson.id);return <div key={lesson.id} className={`instructor-course-builder__lesson-row${draggingLessonId===lesson.id?" is-dragging":""}${dropTargetLessonId===lesson.id?" is-drop-target":""}`} onDragOver={event=>handleLessonDragOver(event,chapter.id,lesson.id)} onDrop={event=>handleLessonDrop(event,chapter.id,lesson.id)}><button type="button" className="instructor-course-builder__lesson-drag" draggable={!q&&!structureWritePending} disabled={Boolean(q)||structureWritePending} aria-label={`Drag to reorder ${lesson.title}`} title={q?"Clear search to reorder lessons":"Drag to reorder lesson"} onDragStart={event=>handleLessonDragStart(event,lesson.id)} onDragEnd={()=>{draggedLessonRef.current="";setDraggingLessonId("");setDropTargetLessonId("");}}><GripVertical size={16} aria-hidden="true" /></button><button type="button" className={`instructor-course-builder__lesson${selectedLesson?.id === lesson.id ? " is-selected" : ""}`} onClick={() => setSelectedLessonId(lesson.id)} aria-current={selectedLesson?.id === lesson.id}><FileText size={15} /><span>{lesson.title}</span><small>{lesson.status}</small></button><span className="instructor-course-builder__lesson-order"><button type="button" aria-label={`Move ${lesson.title} up`} title={q?"Clear search to reorder lessons":"Move lesson up"} disabled={Boolean(q)||structureWritePending||lessonIndex===0} onClick={()=>moveLessonBy(chapter.id,lesson.id,-1)}><ChevronUp size={15} aria-hidden="true" /></button><button type="button" aria-label={`Move ${lesson.title} down`} title={q?"Clear search to reorder lessons":"Move lesson down"} disabled={Boolean(q)||structureWritePending||lessonIndex===chapterLessons.length-1} onClick={()=>moveLessonBy(chapter.id,lesson.id,1)}><ChevronDown size={15} aria-hidden="true" /></button></span>{lesson.status==="draft"&&<button type="button" className="instructor-course-builder__archive" aria-label={`Archive lesson ${lesson.title}`} title="Archive lesson" disabled={archiveStructure.isPending||reorderLessons.isPending} onClick={()=>requestArchive("lessons",lesson)}><Trash2 size={15} /></button>}</div>;})}
          </section>; })}
        </div>
        {!structure.isLoading&&<footer>{chapters.length} {chapters.length===1?"chapter":"chapters"} · {lessons.length} {lessons.length===1?"lesson":"lessons"}</footer>}
      </aside>

      <section className="instructor-course-builder__lesson-workspace">
        {structure.isLoading ? <div className="instructor-course-builder__workspace-skeleton" role="status" aria-label="Loading lesson workspace"><div className="instructor-course-builder__workspace-heading-skeleton"><BuilderSkeleton width="38%" height="24px" /><BuilderSkeleton width="56px" height="24px" /></div><BuilderSkeleton width="22%" height="12px" /><BuilderSkeleton width="100%" height="48px" /><BuilderSkeleton width="22%" height="12px" /><div className="instructor-course-builder__resource-skeletons">{[0, 1].map(index => <div key={index}><BuilderSkeleton width="38px" height="38px" /><span><BuilderSkeleton width="50%" height="11px" /><BuilderSkeleton width="30%" height="9px" /></span><BuilderSkeleton width="72px" height="22px" /></div>)}</div><BuilderSkeleton width="100%" height="130px" /></div> : !selectedLesson ? <div className="instructor-course-builder__empty-workspace"><FileText size={28} /><h2>Select a lesson</h2><p>Choose a lesson from the course structure or create a new one to manage its files.</p></div> : <>
          <header className="instructor-course-builder__lesson-heading"><h2>{selectedLesson.title}</h2><span className={`instructor-course-builder__status is-${selectedLesson.status}`}>{statusText(selectedLesson.status)}</span>{selectedChapter&&<small>{selectedChapter.title}</small>}</header>
          <div className="instructor-course-builder__scroll">
            {resources.isError && <FriendlyErrorNotice error={friendlyError(resources.error)} onRetry={() => void resources.refetch()} />}
            <section className="instructor-course-builder__block"><h3>Description</h3><p className={selectedLesson.description?"instructor-course-builder__description":"instructor-course-builder__description is-empty"}>{selectedLesson.description||"No description added for this lesson."}</p></section>
            <section className="instructor-course-builder__block instructor-course-builder__resource-list" aria-labelledby="lesson-files-heading"><header><h3 id="lesson-files-heading">Videos &amp; files</h3><small>{lessonResources.length} {lessonResources.length===1?"resource":"resources"}</small></header>
              {resources.isLoading ? <div className="instructor-course-builder__resource-skeletons" role="status" aria-label="Loading lesson files">{[0, 1].map(index => <div key={index}><BuilderSkeleton width="38px" height="38px" /><span><BuilderSkeleton width="50%" height="11px" /><BuilderSkeleton width="30%" height="9px" /></span><BuilderSkeleton width="72px" height="22px" /></div>)}</div> : lessonResources.map(resource => { const review = reviewByTarget.get(resource.id); return <article key={resource.id} className="instructor-course-builder__resource"><span className="instructor-course-builder__resource-icon">{resource.resourceKind==="video"?<Video size={18} />:<FileText size={18} />}</span><div><strong>{resource.title}</strong><small>{resource.resourceKind} · {resource.status}</small></div>{reviews.isLoading ? <BuilderSkeleton width="72px" height="22px" /> : <span className={`instructor-course-builder__review-state is-${review?.status ?? "draft"}`}>{review?.status ?? "Not submitted"}</span>}{review?.status === "rejected" && <p role="alert">{copy.content.reviewNotePrefix}{review.rejectionReason}</p>}</article>; })}
              {!lessonResources.length && !resources.isLoading && <div className="instructor-course-builder__no-files"><FileCheck2 size={20} /><strong>No files attached</strong><span>Upload a PDF or MP4 below. Submitted files stay private until approved.</span></div>}
            </section>
            <form data-instructor-guide-target="resource-title" className="instructor-course-builder__block instructor-course-builder__upload" onSubmit={e => { e.preventDefault(); uploadResource.mutate(); }}>
              <h3>Upload video or PDF</h3>
              <label className="instructor-course-builder__field"><span>Resource title</span><input data-instructor-guide-target="resource-title-input" value={resourceTitle} onChange={e => setResourceTitle(e.target.value)} maxLength={240} required placeholder="e.g. Chapter slides" /></label>
              <label data-instructor-guide-target="resource-file" className={`instructor-course-builder__file${file?" has-file":""}`}><UploadCloud size={26} /><strong>{file?.name ?? "Drop a video or PDF here, or browse files"}</strong><small>PDF documents and MP4 videos</small><span className="instructor-course-builder__browse">{file?"Change file":"Browse files"}</span><input ref={fileInputRef} type="file" accept=".pdf,application/pdf,.mp4,video/mp4" onChange={e => { const selected=e.target.files?.[0] ?? null; setFile(selected); setErrorInfo(null); if(selected&&!resourceTitle.trim())setResourceTitle(selected.name.replace(/\.[^.]+$/, "").slice(0,240) || selected.name.slice(0,240)); }} required /></label>
              <p className="instructor-course-builder__private-note"><Lock size={14} /> {copy.content.uploadHelperText}</p>
              {uploadResource.isPending && <p role="status">{uploadProgress===null?"Preparing upload…":uploadProgress<100?`Uploading… ${uploadProgress}%`:"Upload complete. Verifying file…"}</p>}
              <div className="instructor-course-builder__actions"><button type="button" onClick={()=>{setFile(null);if(fileInputRef.current)fileInputRef.current.value="";setResourceTitle("");setErrorInfo(null);}} disabled={!file&&!resourceTitle}>Clear</button><button data-instructor-guide-target="resource-submit" type="submit" className="is-primary" disabled={!file || !resourceTitle.trim() || uploadResource.isPending}>{uploadResource.isPending ? "Uploading and verifying…" : <><Upload size={15} /> {copy.content.uploadButtonLabel}</>}</button></div>
            </form>
          </div>
        </>}
      </section>

      <aside className="instructor-course-builder__settings">
        {structure.isLoading ? <div className="instructor-course-builder__settings-skeleton" role="status" aria-label="Loading lesson settings"><BuilderSkeleton width="52%" height="20px" /><div>{[0, 1, 2].map(index => <span key={index}><BuilderSkeleton width="64px" height="11px" /><BuilderSkeleton width="90px" height="11px" /></span>)}</div><BuilderSkeleton width="40%" height="16px" /><BuilderSkeleton width="100%" height="110px" /><BuilderSkeleton width="40%" height="16px" /><BuilderSkeleton width="100%" height="46px" /></div> : <>
        <h2>Lesson settings</h2>
        <dl className="instructor-course-builder__metadata"><div><dt>Content type</dt><dd><Video size={15} /> {lessonResources.some(item=>item.resourceKind==="video")?"Video lesson":lessonResources.length?"Document lesson":"Not set"}</dd></div><div><dt>Chapter</dt><dd><Folder size={15} /> <span>{selectedChapter?.title ?? "Select a lesson"}</span></dd></div><div><dt>Lesson status</dt><dd><Lock size={15} /> {selectedLesson ? statusText(selectedLesson.status) : "No lesson selected"}</dd></div></dl>
        {selectedLesson&&<section className="instructor-course-builder__side-section"><h3>Lesson publishing</h3>
          {selectedLesson.status==="published"?<small>Lesson published. Student access also depends on course and chapter availability.</small>:reviews.isError?<small>Review status could not be loaded. Refresh and try again.</small>:lessonReview?.status==="submitted"?<small>Waiting for administrator approval.</small>:lessonReview?.status==="rejected"?<small>Returned by administrator: {lessonReview.rejectionReason || "No reason provided."} The lesson must be updated before resubmission.</small>:lessonReview?<small>This lesson version was already reviewed. Update the lesson before resubmitting.</small>:<><small>Send this lesson to an administrator for approval. Files are reviewed separately.</small><div className="instructor-course-builder__actions"><button type="button" className="is-primary" disabled={reviews.isLoading||submitLesson.isPending} onClick={()=>{setNotice("");setErrorInfo(null);submitLesson.mutate();}}>{submitLesson.isPending?"Submitting…":"Submit lesson for review"}</button></div></>}
          <small>Students can open approved content when the course, chapter and release are available.</small>
        </section>}
        <section className="instructor-course-builder__side-section"><h3>Learning materials</h3>
          {selectedLesson&&lessonResources.length?<ul className="instructor-course-builder__material-list">{lessonResources.map(resource=><li key={resource.id}><FileText size={15} /><span>{resource.title}</span></li>)}</ul>:<div className="instructor-course-builder__materials-empty"><FileText size={20} /><span><strong>No files attached</strong><small>{selectedLesson?"Add PDFs, slides or other resources for this lesson.":"Select a lesson to add resources."}</small></span></div>}
        </section>
        <section className="instructor-course-builder__side-section"><h3>File approval</h3>
          <div className="instructor-course-builder__approval"><FileCheck2 size={17} /><span>{!selectedLesson||!lessonResources.length?"No files to submit":`${approvedCount} approved · ${waitingCount} waiting${returnedCount?` · ${returnedCount} returned`:""}`}</span></div>
          <small>Lesson files stay private until approved by an administrator.</small>
        </section>
        </>}
      </aside>
    </div>
  </section>;
}
export default InstructorCourseContentPage;

function statusText(status:string){return status?status.charAt(0).toUpperCase()+status.slice(1):"";}

function BuilderSkeleton({ width = "100%", height = "10px" }: { width?: string; height?: string }) {
  return <span className="instructor-course-builder__skeleton" style={{ width, height }} aria-hidden="true" />;
}

function compareLessonOrder(first:StructureItem,second:StructureItem){
  return first.sortOrder-second.sortOrder||(first.id<second.id?-1:first.id>second.id?1:0);
}

async function saveLessonOrder(brandId:string,courseId:string,chapterId:string,expectedIds:string[],desiredIds:string[]){
  const latest=await listStructure(brandId,courseId);
  const rows=latest.lessons.filter(item=>item.courseChapterId===chapterId&&item.status!=="archived").sort(compareLessonOrder);
  const currentIds=rows.map(item=>item.id);
  if(currentIds.length!==expectedIds.length||currentIds.some((id,index)=>id!==expectedIds[index])){
    throw new Error("This lesson list changed. Reload the course and try again.");
  }
  if(desiredIds.length!==currentIds.length||new Set(desiredIds).size!==currentIds.length||desiredIds.some(id=>!currentIds.includes(id))){
    throw new Error("The requested lesson order is invalid. Reload the course and try again.");
  }
  const temporaryOrder=Math.max(0,...latest.lessons.map(item=>item.sortOrder))+1;
  if(temporaryOrder>2147483647)throw new Error("The lesson order cannot be updated because the course has reached its order limit.");
  const saveAtOrder=async(row:StructureItem,sortOrder:number)=>{
    const updated=await updateStructureRecord(brandId,courseId,"lessons",row.id,{sortOrder,expectedVersion:row.version,reason:"Instructor reordered course lessons"});
    row.sortOrder=updated.sortOrder;row.version=updated.version;
  };
  for(let targetIndex=0;targetIndex<desiredIds.length;targetIndex++){
    const fromIndex=rows.findIndex(item=>item.id===desiredIds[targetIndex]);
    if(fromIndex<0)throw new Error("A lesson disappeared while the course was being reordered.");
    if(fromIndex===targetIndex)continue;
    const moved=rows[fromIndex]!;
    const orderSlots=rows.map(item=>item.sortOrder);
    await saveAtOrder(moved,temporaryOrder);
    if(fromIndex<targetIndex){
      for(let index=fromIndex+1;index<=targetIndex;index++)await saveAtOrder(rows[index]!,orderSlots[index-1]!);
    }else{
      for(let index=fromIndex-1;index>=targetIndex;index--)await saveAtOrder(rows[index]!,orderSlots[index+1]!);
    }
    await saveAtOrder(moved,orderSlots[targetIndex]!);
    rows.splice(fromIndex,1);rows.splice(targetIndex,0,moved);
  }
  const confirmed=await listStructure(brandId,courseId);
  const confirmedIds=confirmed.lessons.filter(item=>item.courseChapterId===chapterId&&item.status!=="archived").sort(compareLessonOrder).map(item=>item.id);
  if(confirmedIds.some((id,index)=>id!==desiredIds[index])||confirmedIds.length!==desiredIds.length){
    throw new Error("The server did not confirm the requested lesson order. Reload the course and review it before trying again.");
  }
}
