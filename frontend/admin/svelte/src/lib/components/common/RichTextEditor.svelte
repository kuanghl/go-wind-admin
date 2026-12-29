<script lang="ts">
	import DOMPurify from 'dompurify';

	let { value = $bindable(''), placeholder = '', id }: { value?: string; placeholder?: string; id?: string } = $props();

	let editor: HTMLDivElement | undefined;

	$effect(() => {
		if (editor) {
			const safe = DOMPurify.sanitize(value ?? '');
			if (editor.innerHTML !== safe) editor.innerHTML = safe;
		}
	});

	function exec(command: string, arg?: string): void {
		editor?.focus();
		document.execCommand(command, false, arg);
		if (editor) value = DOMPurify.sanitize(editor.innerHTML);
	}

	function handleInput(): void {
		if (editor) value = DOMPurify.sanitize(editor.innerHTML);
	}
</script>

<div class="rounded-lg border border-input bg-background">
	<div class="flex items-center gap-1 border-b border-border px-2 py-1 text-xs">
		<button type="button" class="rounded px-1.5 py-0.5 hover:bg-muted" title="Bold" onclick={() => exec('bold')}>
			<b>B</b>
		</button>
		<button type="button" class="rounded px-1.5 py-0.5 hover:bg-muted" title="Italic" onclick={() => exec('italic')}>
			<i>I</i>
		</button>
		<button type="button" class="rounded px-1.5 py-0.5 hover:bg-muted" title="Underline" onclick={() => exec('underline')}>
			<u>U</u>
		</button>
		<button type="button" class="rounded px-1.5 py-0.5 hover:bg-muted" title="Bullet list" onclick={() => exec('insertUnorderedList')}>
			•
		</button>
		<button type="button" class="rounded px-1.5 py-0.5 hover:bg-muted" title="Numbered list" onclick={() => exec('insertOrderedList')}>
			1.
		</button>
	</div>
	<div
		{id}
		bind:this={editor}
		contenteditable="true"
		role="textbox"
		aria-multiline="true"
		aria-label={placeholder || 'Rich text editor'}
		tabindex="0"
		class="min-h-[180px] max-h-[320px] overflow-y-auto px-3 py-2 text-sm outline-none"
		oninput={handleInput}
	></div>
</div>
